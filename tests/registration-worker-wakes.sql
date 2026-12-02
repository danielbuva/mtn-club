-- Run with the event-driven migration installed on the local integration DB.
-- Rollback prevents any HTTP request from being sent.
begin;

do $test$
declare
  member_id uuid := gen_random_uuid();
  trip_id uuid := gen_random_uuid();
  guardian_request_id uuid := gen_random_uuid();
  message_id uuid := gen_random_uuid();
  queued_before integer;
  deadline timestamptz := date_trunc('minute', now(), 'UTC') + interval '7 hours';
  retry_at timestamptz := deadline + interval '2 minutes';
  deadline_job text := 'registration-deadline-' || extract(epoch from deadline + interval '1 minute')::bigint;
  retry_job text := 'registration-delivery-' || extract(epoch from retry_at + interval '1 minute')::bigint;
begin
  if not exists (select 1 from vault.secrets where name = 'registration_worker_url') then
    perform vault.create_secret('https://example.invalid/api/internal/registration/process', 'registration_worker_url');
    perform vault.create_secret(repeat('t', 32), 'registration_worker_secret');
  end if;
  select count(*) into queued_before from net.http_request_queue;

  insert into auth.users(id, email) values (member_id, member_id || '@example.test');
  insert into public.trips(id, title, lifecycle_status, starts_at, ends_at, created_by)
    values (trip_id, 'Worker scheduling test', 'published', deadline + interval '24 hours',
      deadline + interval '25 hours', member_id);
  insert into public.trip_rsvps(trip_id, user_id, status, registration_state)
    values (trip_id, member_id, 'going', 'confirmed');
  if not exists (select 1 from cron.job where jobname = deadline_job and active) then
    raise exception 'A confirmed RSVP should schedule the reminder deadline';
  end if;

  insert into public.registration_notifications(id, trip_id, user_id, kind, dedupe_key)
    values (message_id, trip_id, member_id, 'confirmed', message_id::text);
  insert into public.guardian_requests(id, participant_id, needs_membership)
    values (guardian_request_id, member_id, true);
  update public.guardian_requests set status = 'signed' where id = guardian_request_id;
  if (select count(*) from registration_private.guardian_notifications n where n.request_id = guardian_request_id) <> 2
    or (select count(*) from net.http_request_queue) <> queued_before + 1 then
    raise exception 'New registration and guardian notifications should queue one commit-time HTTP wake';
  end if;

  update public.registration_notifications set next_attempt_at = retry_at where id = message_id;
  if not exists (select 1 from cron.job where jobname = retry_job and active) then
    raise exception 'A pending retry should have a scheduled alarm';
  end if;

  update public.registration_notifications set status = 'sent' where id = message_id;
  update registration_private.guardian_notifications n set finished_at = now() where n.request_id = guardian_request_id;
  perform registration_private.run_worker_wake(retry_job, now(), false);
  if exists (select 1 from cron.job where jobname = retry_job)
    or (select count(*) from net.http_request_queue) <> queued_before + 1 then
    raise exception 'An empty retry alarm should retire without waking Vercel';
  end if;
end;
$test$;

rollback;
