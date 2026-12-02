begin;

-- The extensions can only run in their configured database. Replay databases
-- install the application schema without starting any scheduled work.
do $extensions$
begin
  if current_database() = current_setting('cron.database_name', true)
    or current_database() = 'postgres' then
    create extension if not exists pg_cron;
    create extension if not exists pg_net with schema extensions;
  end if;
end;
$extensions$;

-- A named alarm covers all work of the same kind due in that minute.
create function registration_private.schedule_worker_wake(p_due timestamptz, p_maintenance boolean)
returns void language plpgsql set search_path = '' as $$
declare
  due timestamptz;
  local_due timestamp;
  job_name text;
begin
  if p_due is null or to_regclass('cron.job') is null then return; end if;
  if not exists (
    select 1 from vault.secrets where name = 'registration_worker_url'
  ) then return; end if;

  due := date_trunc('minute', greatest(p_due, clock_timestamp()), 'UTC') + interval '1 minute';
  local_due := due at time zone current_setting('cron.timezone');
  job_name := format('registration-%s-%s',
    case when p_maintenance then 'deadline' else 'delivery' end,
    extract(epoch from due)::bigint);
  if exists (select 1 from cron.job where jobname = job_name and active) then return; end if;

  perform cron.schedule(
    job_name,
    to_char(local_due, 'FMMI FMHH24 FMDD FMMM') || ' *',
    format('select registration_private.run_worker_wake(%L, %L::timestamptz, %L::boolean)',
      job_name, to_char(due at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), p_maintenance)
  );
end;
$$;

create function registration_private.dispatch_worker()
returns void language plpgsql set search_path = '' as $$
declare
  worker_url text;
  worker_secret text;
  bypass_secret text;
begin
  if to_regclass('net.http_request_queue') is null then return; end if;
  select decrypted_secret into worker_url from vault.decrypted_secrets
    where name = 'registration_worker_url';
  select decrypted_secret into worker_secret from vault.decrypted_secrets
    where name = 'registration_worker_secret';
  if worker_url is null or worker_url !~ '^https://' or
    worker_secret is null or length(worker_secret) < 32 then return; end if;
  select decrypted_secret into bypass_secret from vault.decrypted_secrets
    where name = 'registration_vercel_bypass';

  -- pg_net starts the HTTP request after the surrounding transaction commits.
  perform net.http_post(
    url := worker_url,
    headers := jsonb_build_object('Content-Type', 'application/json',
      'Authorization', 'Bearer ' || worker_secret) ||
      case when bypass_secret is null then '{}'::jsonb
        else jsonb_build_object('x-vercel-protection-bypass', bypass_secret) end,
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  );
end;
$$;

create function registration_private.run_worker_wake(
  p_job text, p_due timestamptz, p_maintenance boolean
) returns void language plpgsql set search_path = '' as $$
begin
  -- The cron date expression has no year field.
  if clock_timestamp() < p_due then return; end if;
  perform cron.unschedule(p_job);
  if p_maintenance then
    begin
      perform public.registration_maintenance();
    exception when others then
      perform public.registration_worker_result('deadline_failed');
      perform registration_private.schedule_worker_wake(clock_timestamp() + interval '1 minute', true);
      raise warning 'Registration deadline processing failed (SQLSTATE %)', sqlstate;
    end;
  elsif exists (
    select 1 from public.registration_notifications
    where (status = 'pending' and next_attempt_at <= now())
      or (status = 'sending' and leased_until <= now())
  ) or exists (
    select 1 from registration_private.guardian_notifications
    where finished_at is null and next_attempt_at <= now()
      and (leased_until is null or leased_until <= now())
  ) then
    -- Recheck the durable queues even if this HTTP request is lost or the
    -- worker exits before claiming a job. An empty queue just retires the alarm.
    perform registration_private.schedule_worker_wake(clock_timestamp() + interval '1 minute', false);
    perform registration_private.dispatch_worker();
  end if;
end;
$$;

create function registration_private.wake_on_notification()
returns trigger language plpgsql security definer set search_path = '' as $$
declare due timestamptz;
begin
  if tg_table_name = 'guardian_notifications' then
    if new.finished_at is not null then return null; end if;
    due := greatest(new.next_attempt_at, new.leased_until);
  elsif new.status = 'pending' then
    due := new.next_attempt_at;
  elsif new.status = 'sending' then
    due := new.leased_until;
  end if;
  if due is null then return null; end if;

  if due <= now() then
    -- A bulk enqueue needs only one HTTP request and one backup wake.
    if current_setting('registration.worker_dispatched', true) = txid_current()::text then
      return null;
    end if;
    perform set_config('registration.worker_dispatched', txid_current()::text, true);
    perform registration_private.schedule_worker_wake(clock_timestamp() + interval '1 minute', false);
    perform registration_private.dispatch_worker();
  else
    perform registration_private.schedule_worker_wake(due, false);
  end if;
  return null;
end;
$$;

create trigger registration_notification_wake
after insert or update of next_attempt_at, leased_until on public.registration_notifications
for each row execute function registration_private.wake_on_notification();

create trigger guardian_notification_wake
after insert or update of next_attempt_at, leased_until on registration_private.guardian_notifications
for each row execute function registration_private.wake_on_notification();

-- Use the same due-time calculation for scheduling and for generating reminders.
create function registration_private.trip_reminder_due(
  p_state text, p_started_signup timestamptz, p_departure timestamptz,
  p_timezone text, p_closing timestamptz
) returns timestamptz language sql stable set search_path = '' as $$
  select case
    when p_state = 'incomplete' and p_started_signup > p_departure - interval '24 hours'
    then greatest(p_started_signup + interval '2 hours',
      least(((p_departure at time zone p_timezone)::date - 1 + time '18:00') at time zone p_timezone,
        least(p_departure, p_closing) - interval '2 hours'))
    else p_departure - interval '24 hours'
  end
$$;

do $migration$
declare definition text;
  block_start integer;
  block_end integer;
begin
  definition := pg_get_functiondef('public.registration_maintenance()'::regprocedure);
  block_start := strpos(definition, 'due:=t.starts_at-interval');
  block_end := strpos(definition, 'if now()<due then');
  if block_start = 0 or block_end <= block_start then
    raise exception 'Registration maintenance reminder calculation has changed';
  end if;
  execute overlay(definition placing
    'due:=registration_private.trip_reminder_due(r.registration_state,r.created_at,t.starts_at,t.time_zone,t.rsvp_deadline); '
    from block_start for block_end - block_start);
end;
$migration$;

create function registration_private.schedule_trip_wakes(p_trip uuid, p_user uuid default null)
returns void language plpgsql set search_path = '' as $$
declare
  trip public.trips;
  reminder timestamptz;
begin
  if not exists (select 1 from vault.secrets where name = 'registration_worker_url') then return; end if;
  select * into trip from public.trips where id = p_trip and lifecycle_status = 'published' and starts_at > now();
  if not found then return; end if;

  if p_user is null and trip.registration_opens_at < least(trip.starts_at, trip.rsvp_deadline)
    and coalesce(trip.registration_open_announced_at < trip.registration_opens_at, true)
    and exists (select 1 from public.trip_registration_settings where trip_id = p_trip and enabled)
    and exists (select 1 from public.club_admin_settings where registration_enabled) then
    perform registration_private.schedule_worker_wake(trip.registration_opens_at, true);
  end if;

  for reminder in
    select distinct registration_private.trip_reminder_due(
      r.registration_state, coalesce((select max(e.created_at) from public.registration_events e
        where e.trip_id = p_trip and e.user_id = r.user_id and e.kind = 'begin_signup'), r.created_at),
      trip.starts_at, trip.time_zone, trip.rsvp_deadline)
    from public.trip_rsvps r
    where r.trip_id = p_trip and (p_user is null or r.user_id = p_user)
      and r.registration_state in ('confirmed', 'incomplete')
      and not exists (select 1 from public.registration_notifications n where n.dedupe_key =
        (case when r.registration_state = 'confirmed' then 'reminder' else 'incomplete_reminder' end)
        || ':' || p_trip || ':' || r.user_id || ':' || trip.starts_at)
  loop
    perform registration_private.schedule_worker_wake(reminder, true);
  end loop;
end;
$$;

create function registration_private.wake_on_deadline_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare trip_id uuid;
begin
  if to_regclass('cron.job') is null then return null; end if;
  case tg_table_name
    when 'trips' then
      perform registration_private.schedule_trip_wakes(new.id);
    when 'trip_registration_settings' then
      if new.enabled then perform registration_private.schedule_trip_wakes(new.trip_id); end if;
    when 'club_admin_settings' then
      if new.registration_enabled then
        for trip_id in select id from public.trips where lifecycle_status = 'published' and starts_at > now()
        loop
          perform registration_private.schedule_trip_wakes(trip_id);
        end loop;
      end if;
    when 'registration_offers' then
      if new.status = 'pending' then perform registration_private.schedule_worker_wake(new.expires_at, true); end if;
    when 'trip_rsvps' then
      perform registration_private.schedule_trip_wakes(new.trip_id, new.user_id);
    when 'registration_events' then
      -- begin_signup is recorded after the RSVP change, so use the final timestamp.
      perform registration_private.schedule_trip_wakes(new.trip_id, new.user_id);
    when 'profile_email_consent_events' then
      for trip_id in
        select r.trip_id from public.trip_rsvps r join public.trips t on t.id = r.trip_id
        where r.user_id = new.user_id and r.registration_state in ('confirmed', 'incomplete')
          and t.starts_at > now()
      loop
        perform registration_private.schedule_trip_wakes(trip_id, new.user_id);
      end loop;
  end case;
  return null;
end;
$$;

create trigger registration_trip_wakes
after insert or update of lifecycle_status, starts_at, time_zone, registration_opens_at, rsvp_deadline
on public.trips for each row execute function registration_private.wake_on_deadline_change();

create trigger registration_settings_wakes
after insert or update of enabled on public.trip_registration_settings
for each row execute function registration_private.wake_on_deadline_change();

create trigger registration_global_wakes
after update of registration_enabled on public.club_admin_settings
for each row when (old.registration_enabled is distinct from new.registration_enabled)
execute function registration_private.wake_on_deadline_change();

create trigger registration_offer_wakes
after insert or update of expires_at on public.registration_offers
for each row execute function registration_private.wake_on_deadline_change();

create trigger registration_rsvp_wakes
after insert or update of registration_state on public.trip_rsvps
for each row when (new.registration_state in ('confirmed', 'incomplete'))
execute function registration_private.wake_on_deadline_change();

create trigger registration_signup_wakes
after insert on public.registration_events for each row when (new.kind = 'begin_signup')
execute function registration_private.wake_on_deadline_change();

create trigger registration_reminder_preference_wakes
after insert on public.profile_email_consent_events
for each row when (new.preferences @> '{"email":true,"tripUpdates":true,"tripReminders":true}')
execute function registration_private.wake_on_deadline_change();

-- Rebuild alarms after configuration or if the database was offline at a deadline.
create function registration_private.reschedule_worker_wakes()
returns void language plpgsql set search_path = '' as $$
declare
  item record;
begin
  if to_regclass('cron.job') is null then return; end if;
  for item in select id from public.trips where lifecycle_status = 'published' and starts_at > now()
  loop
    perform registration_private.schedule_trip_wakes(item.id);
  end loop;
  for item in
    select distinct expires_at from public.registration_offers where status = 'pending'
  loop
    perform registration_private.schedule_worker_wake(item.expires_at, true);
  end loop;
  for item in
    select case when status = 'pending' then next_attempt_at else leased_until end as due
    from public.registration_notifications where status in ('pending', 'sending')
    union
    select greatest(next_attempt_at, leased_until)
    from registration_private.guardian_notifications where finished_at is null
  loop
    perform registration_private.schedule_worker_wake(item.due, false);
  end loop;
end;
$$;

revoke all on function
  registration_private.schedule_worker_wake(timestamptz, boolean),
  registration_private.dispatch_worker(),
  registration_private.run_worker_wake(text, timestamptz, boolean),
  registration_private.wake_on_notification(),
  registration_private.trip_reminder_due(text, timestamptz, timestamptz, text, timestamptz),
  registration_private.schedule_trip_wakes(uuid, uuid),
  registration_private.wake_on_deadline_change(),
  registration_private.reschedule_worker_wakes()
from public, anon, authenticated, service_role;

-- Existing environments can switch over in the same transaction as the triggers.
do $migration$
begin
  if to_regclass('cron.job') is not null then
    perform cron.unschedule(jobid) from cron.job where jobname = 'registration-worker';
  end if;
end;
$migration$;
select registration_private.reschedule_worker_wakes();

commit;
