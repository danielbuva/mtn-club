# Trip registration operations

## Open or manage a trip

1. In trip settings, choose who can register, the opening time and deadline, capacity, waitlist, questions, and required documents. All-day or TBA trips need an explicit deadline. Review [waivers and guardian consent](ANNUAL_WAIVER_RUNBOOK.md) before opening.
2. Confirm the site-wide switch in **Admin → Registration** and the trip’s own switch in its registration settings. For a first rollout, configure one pilot trip before turning the global switch on. Closing registration blocks new signups and submissions. Participants can still manage existing reservations from **My trips**.
3. Use **Admin → Trips → Registrations** for the roster. Authorized community-trip managers can open `/trips/[tripId]/registrations`. Public host credit does not grant management access.

Active membership is the default requirement. Provisional access is insufficient. The signed-in account option is separate from trip visibility. A suspension or ban blocks participation. Official trips default to requiring a waiver and emergency contact. Review both before opening registration. A participant confirms or updates their trip contact during registration.

- Confirmed seats and unexpired offers count toward capacity. Organizers choose who receives an offer from the eligible waitlist. Expiry restores the original waitlist position. Declining an offer cancels it.
- Offers default to 24 hours and expire by registration close. Revoke affected offers before moving the deadline earlier. Canceling a trip cancels active registrations and revokes offers.
- Membership expiry flags confirmed participants for review. Mark attendance **Present** only once eligibility and requirements are complete. Restrict roster exports, contact details, and guardian evidence to authorized people.
- Transportation preferences can collect passenger seats offered or whether someone needs a ride. Organizers coordinate rides separately.

## Environment and delivery setup

Production registration mail uses a dedicated Resend sending key and verified sender. Use the canonical app URL for links. Keep secrets in Supabase Vault or server-only Vercel settings. [App environment](docs/development.md)

| Vercel variable | Purpose |
| --- | --- |
| `REGISTRATION_EMAIL_ENABLED` | Enable registration sends after controlled delivery checks |
| `REGISTRATION_RESEND_API_KEY` | Registration sender key |
| `REGISTRATION_EMAIL_FROM` | Verified sender |
| `REGISTRATION_WORKER_SECRET` | Server-only worker token, at least 32 characters |
| `REGISTRATION_RESEND_WEBHOOK_SECRET` | Signing secret for the Resend delivery webhook |

1. Configure Resend delivery, bounce, and failure events at `/api/registration/webhook`. `sent` means Resend accepted the message. `delivered` requires a verified webhook.
2. In Supabase Vault, set `registration_worker_url` to the environment’s HTTPS `/api/internal/registration/process` endpoint and `registration_worker_secret` to the matching Vercel value. A protected preview uses `registration_vercel_bypass` as a request header. Keep the full preview webhook URL private if it contains an automation secret.
3. Verify the authorized POST reaches the worker before applying the scheduler migration in a new environment. The migration removes the old polling job and schedules outstanding work. After changing Vault settings, use [configure-registration-worker.sql](scripts/configure-registration-worker.sql) as the database owner to rebuild alarms.
4. Use controlled test recipients to check delivery, webhook status, and opt-out behavior. Leave a paused preview closed until an officer authorizes hosted testing.

## Notification behavior and recovery

The database commits a notification job with the registration change. New jobs wake the worker after commit. Supabase Cron schedules retries and deadlines. The worker checks consent and current trip status before each send. Expired offers and obsolete reminders are skipped. A suppressed email does not withdraw a seat offer.

**Profile → Privacy** controls club email. The master switch suppresses club mail without changing individual preferences. For broadcasts, use the matching consent-filtered export. Members can see status and offers in **My trips**.

| Symptom | Action |
| --- | --- |
| Pending jobs are getting older | Check **Admin → Registration**, Cron jobs named `registration-deadline-*` and `registration-delivery-*`, and the Vercel response. An idle queue can have an old last-run timestamp. |
| Alarm was missed during an outage | Fix callback access and rerun [configure-registration-worker.sql](scripts/configure-registration-worker.sql). |
| Mail provider is down or returns errors | Check sender, key, quota, and webhook status. Leave pending jobs to retry after repair. |
| Delivery is unknown | Check Resend before replaying. Keep the job ID for deduplication. Attempts older than 23 hours are not retried automatically. |
| Worker rollback is required | Restore minute-by-minute polling with [configure-registration-cron.sql](scripts/configure-registration-cron.sql). One-shot wakes may overlap during recovery. Reapply the worker configuration after checking the callback. |

For a registration email incident, set `REGISTRATION_EMAIL_ENABLED=false`. Guardian mail uses the configured sender independently. For a registration incident, close the affected trip or global switch. Keep queue history, waiver evidence, and registration records intact.

## Local acceptance

Run the [local integration suite](tests/integration/README.md) for signup, waitlist, expiry, cancellation, authorization, and worker scheduling. Use synthetic participants and a disposable database.

Keep personalized registration snapshots out of shared caches. Use `registration_command` for mutations and preserve the request ID and expected revision when retrying the same command.
