-- Run as the database owner after applying the event-driven worker migration
-- and verifying the worker URL and secret in Vault for this environment.
-- Rebuild outstanding alarms before stopping the legacy polling job.
do $$
begin
  if not exists (select 1 from vault.decrypted_secrets
    where name = 'registration_worker_url' and decrypted_secret ~ '^https://')
    or not exists (select 1 from vault.decrypted_secrets
    where name = 'registration_worker_secret' and length(decrypted_secret) >= 32)
  then
    raise exception 'Configure the registration worker URL and secret in Vault first.';
  end if;

  perform registration_private.reschedule_worker_wakes();
  perform cron.unschedule(jobid) from cron.job where jobname = 'registration-worker';
end;
$$;
