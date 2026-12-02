# UNLV Mountain Club Operations Runbook

This document contains no secrets. Credentials, recovery codes, banking details, and identity-verification information belong in the club's private Bitwarden organization.

## Table of contents

1. [System overview](#1-system-overview)
2. [Ownership and access](#2-ownership-and-access)
3. [Deployments and environments](#3-deployments-and-environments)
4. [Public fair release](#4-public-fair-release)
5. [Supabase changes](#5-supabase-changes)
6. [Gallery operations](#6-gallery-operations)
7. [Future Stripe release gate](#7-future-stripe-release-gate)
8. [Membership operations](#8-membership-operations)
9. [Incident response](#9-incident-response)
10. [Leadership transfer](#10-leadership-transfer)
11. [Migration-backed releases and recovery](#migration-backed-releases-and-recovery)
12. [Operational metrics](#operational-metrics)

## 1. System overview

| Service | Purpose | Required ownership |
| --- | --- | --- |
| GitHub | Source and CI | Club organization |
| Vercel | Hosting and environment configuration | Club team |
| Supabase | Auth, database, and gallery storage | Club organization |
| Stripe | Disabled future one-time checkout skeleton | Club organization |
| Namecheap | Domain and DNS | Club-controlled account |
| Bitwarden | Secrets and recovery material | Club organization |

The public involvement-fair flow is `/welcome` → `/join`. Open community invites and weekly meets are free; member-only Discord invites are separate. `/membership-sign-up` creates the person's account and records the membership form. Current $25 dues are sent through Zelle to `(702) 217-9376`; `/membership` is a private account-status page. Club leadership verifies Zelle activity and confirms membership in `/admin/membership`.

The canonical production origin is `https://unlvmountainclub.com`. `https://unlvmountain.club` is a secondary domain and should permanently redirect to the canonical origin.

## 2. Ownership and access

- At least two current officers must have appropriate access to production infrastructure and the private vault.
- Stripe and its payout bank must never be controlled only by a personal account.
- Use password-manager-generated credentials and authenticator-app TOTP.
- Store recovery codes in the private vault. Do not use SMS as the only second factor.
- Review access at every officer transition and remove former officers.

## 3. Deployments and environments

Trip registration has a separate release gate: [RSVP runbook](RSVP_RUNBOOK.md). It ships disabled until waiver content, guardian review, notification delivery, and a controlled pilot are verified.

Authentication has an additional required release gate: [Authentication runbook](AUTH_RUNBOOK.md). It covers SMTP sign-off, managed Turnstile, safe account linking, the confirmation-on security decision, informational verification, safe redirects, branded templates, and device testing. Deploy compatible handlers before enabling global CAPTCHA or changing recovery email templates.

Production deploys from `main`. Before merging, check that both `verify` and `integration` passed for the proposed commit and that the matching Vercel preview works. The first job covers the build, types, formatting, unit tests and mocked auth browser tests. The second replays the database and exercises real local services and browsers. [CI workflow](.github/workflows/ci.yml)

On December 1, 2026 GitHub reported `main` as unprotected. A successful CI run alone gives no assurance that merges or deployments wait for both checks. The repository owner can make those jobs required under Settings → Rules. After enabling a rule, verify it on a pull request before relying on it. The release officer can check the current setting with `gh api repos/danielbuva/mtn-club/branches/main --jq .protected`.

Required public configuration:

- `NEXT_PUBLIC_SITE_URL=https://unlvmountainclub.com`
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_DISCORD_INVITE_URL`
- `NEXT_PUBLIC_INSTAGRAM_URL`

Required server-only configuration for Supabase administration:

- `SUPABASE_SECRET_KEY`

Future Stripe configuration, required only if online checkout work resumes:

- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `STRIPE_MEMBERSHIP_PRICE_ID`
- `STRIPE_LIVE_MODE`
- `MEMBERSHIP_CHECKOUT_ENABLED`

Never place a Stripe secret in a browser-public environment variable. If that ever happened, rotate it and inspect historical deployment logs and browser bundles. Preview deployments must use a separate Supabase test project and Stripe test mode; they must never create test payments or memberships in production.

`MEMBERSHIP_CHECKOUT_ENABLED=false` is the current production setting and blocks new Checkout Sessions inside the server action. It does not disable the webhook, so an already-created valid Session can still finish safely.

## 4. Public fair release

Before printing or publishing the fair sign:

1. Confirm the production Discord invite, Instagram link, Involvement Center link, contact email, schedule, and membership price.
2. Review the generated Thursday, November 26 meetup. It is withheld by default pending an officer decision about the Thanksgiving closure.
3. Deploy with `MEMBERSHIP_CHECKOUT_ENABLED=false`.
4. Generate print candidates with `pnpm generate:fair-qr https://unlvmountainclub.com`.
5. Test both M and Q candidates at final physical size, then keep the one that scans most reliably.
6. Test the actual sign under glare, shadows, angles, slow cellular service, Discord installed and not installed, and older/newer iOS and Android phones.
7. Print readable `/welcome` and Discord-invite fallbacks below the QR.

The encoded campaign destination is `/welcome?source=fall-2026-involvement-fair`. Analytics are anonymous, may fail without blocking navigation, and must never contain identity or payment data.

## 5. Supabase changes

The September 2026 feature migrations are applied in production. They add the public Fall 2026 schedule and host credits, gallery storage and metadata, membership applications, provisional read access, Zelle confirmation, future payment entitlements, webhook processing, officer review actions, and public-policy fixes. The generated TypeScript types come from the resulting live schema.

The Fall 2026 schedule migration keeps public host credits separate from authenticated `trip_leaders`; public credit never grants application access. New service functions are revoked from anonymous and ordinary authenticated clients unless a migration explicitly exposes a safe, self-only RPC.

Before future schema work, apply migrations in timestamp order to a separate Supabase test project, run application CI and SQL contract tests, then apply to production and re-run the Supabase security and performance advisors. Record the recovery point and verify that the database and media backups are available before applying a production schema change.

Supabase leaked-password protection requires the Pro plan and is intentionally deferred. Enable and test it if the project upgrades.

## 6. Gallery operations

The public `/gallery` reads only published metadata. Officers use `/admin/gallery` to upload, add required alt text, link an optional trip, order, publish, unpublish, or remove photos. The bucket is private. The app checks photo and trip visibility on every image request. An external link should point to media that is already approved for public access, since the upstream host controls its availability. The `club_gallery` bucket permits JPEG, PNG, WebP, and AVIF images up to 10 MB.

Before publishing a photo, confirm that the club may publish it, that the alt text describes the image, and that its title/caption do not expose private trip logistics or personal information. Existing cover art is not automatically club history.

## 7. Future Stripe release gate

Checkout must remain disabled until every item below is complete:

- President and treasurer approve $25, the 12-month term, refund rules, benefits, and nonstudent eligibility.
- The rules are checked against the current constitution and current UNLV student-organization requirements.
- Age/minor policy, privacy notice, dues notice, and refund notice are published.
- Each advertised benefit exists and its limits are accurate.
- Stripe onboarding, organization-controlled banking, charges, and payouts are enabled with at least two current officers holding appropriate access.
- Separate $25 USD one-time Prices exist in test and live mode.
- The production webhook points to `/api/stripe/webhook` and is healthy.
- The separate Supabase test project passes successful payment, cancellation, delayed/failed payment, invalid signature, duplicate/reordered delivery, simultaneous Sessions, renewal, expiry, leap day, refund, dispute, restriction, RLS, and review-queue tests.
- One controlled live purchase and full refund has succeeded.

Only after sign-off should production receive `MEMBERSHIP_CHECKOUT_ENABLED=true`. The webhook remains enabled at all times.

## 8. Membership operations

The membership model separates account restriction, club role, payment-backed entitlement, and explicit access override. Suspension or banning always wins. The client receives only safe payment-history fields and never sees Stripe or webhook identifiers.

Current Zelle applications appear at `/admin/membership`:

- Cross-reference the applicant's paid declaration with the club's Zelle activity for `(702) 217-9376`.
- Applicants who mark dues paid receive provisional read-only member access. They cannot create trips, RSVP, join carpools, comment, or use other member mutations until leadership confirms them.
- A minor cannot receive provisional or full access until leadership records parent or guardian consent.
- Confirm membership only after the account email, dues payment, and age/consent checks all pass. Confirmation creates a 12-calendar-month access grant.
- If Zelle cannot be verified, do not confirm the application. Ask the applicant for their payment record and resolve the discrepancy outside the public dashboard.

Future Stripe review cases also appear at `/admin/membership` while the skeleton remains in the repository:

- A second distinct successful payment within 24 hours is recorded without an automatic extra year. Approve it only after confirming intent, or refund it.
- Partial refunds and refunds involving stacked renewals require review.
- A dispute suspends automatically only when its grant currently provides access; other disputes require review.
- Record a clear resolution. Never mark a Stripe refund resolved before its verified webhook updates the database.

For reconciliation, compare Stripe Events and Payments with `stripe_webhook_events`, `membership_checkout_attempts`, and service-only `membership_payments`. Never expose those base tables to clients. Failed webhook events remain retryable.

## 9. Incident response

### Site unavailable

1. Record the affected journey, UTC interval and production deployment revision. Try a public page without signing in. Use the same route and device class in the isolated environment for account or registration reproduction.
2. Filter Vercel Runtime Logs by environment, deployment, time and status. Check Supabase service status and Auth or Postgres errors in the same interval. A form can return an expected application error in an HTTP 200 response. For notification delays, inspect the last successful worker run, oldest pending job and failure categories in `/admin/registration`. [Vercel runtime logs](https://vercel.com/docs/logs/runtime) · [Registration recovery](RSVP_RUNBOOK.md#notification-behavior-and-recovery)
3. Keep diagnosis in the private incident record. For a request failure rate, use the same environment, route group and interval for both counts. Divide server 5xx responses by total requests. Record missing totals as unavailable. Keep raw URLs, query strings, payloads, member details and provider logs out of public issues.
4. If the release introduced the incident, restore a compatible app deployment and repeat the affected journey. Follow the database recovery procedure below for damaged data.

### Payments unhealthy

1. Set `MEMBERSHIP_CHECKOUT_ENABLED=false` to stop new Sessions.
2. Leave `/api/stripe/webhook` active.
3. Inspect Stripe delivery attempts and failed `stripe_webhook_events`.
4. Reconcile any paid Session that did not receive an entitlement before re-enabling checkout.

### Suspected secret exposure

1. Disable checkout if Stripe may be affected.
2. Rotate the affected key or webhook secret in its provider.
3. Update Vercel and the private vault.
4. Inspect access/deployment logs and reconcile unexpected payments or writes.
5. Document impact and follow-up actions without placing secrets in GitHub.

## 10. Leadership transfer

The GitHub repository was public and owned by an individual account on December 1, 2026. The service table above records the intended club ownership. The outgoing maintainer and president should agree on a club-controlled GitHub organization, confirm two owners can recover it, and verify Vercel’s repository connection before authorizing a transfer.

1. In the private vault, record the primary officer, backup officer and recovery method for each service in the table, plus Google and Discord OAuth, Resend and Turnstile. Include the actual registrar expiry date, renewal method and recovery mailbox. Incoming officers should sign in from their own accounts.
2. Before an outgoing super admin leaves, they can open Admin → Accounts → the successor’s account and choose **Make Super Admin**. Each successor should sign in independently, open Accounts and confirm they can see the protected role controls. Have the technical maintainer locate production and preview separately in Vercel and Supabase. With the intended environment configured, run `pnpm supabase:check-link`, then `pnpm test:admin:production`. The second command uses count-only or zero-row reads and the build’s schema sentinel. It checks role assignments, one active club term, access to required tables and anonymous visibility. It flags open deletion jobs for private follow-up. An empty table can pass a visibility check; the isolated database suite tests permissions with populated fixtures.
3. Locate the latest usable database recovery point, separate gallery-object backup and decryption material. Record the dates, retention, people able to restore them, and the date and elapsed time of the last successful rehearsal. If an item is unknown, assign an owner and date in the vault. The repository establishes schema replay; recovery coverage for the live club requires this private evidence.
4. Ask the incoming maintainer to run the local integration suite and locate a previous compatible deployment. Complete the isolated recovery rehearsal below. Once the incoming officers confirm access, remove outgoing roles, transfer renewal and billing responsibility, and rotate shared credentials with their dependent integrations.

## Migration-backed releases and recovery

For the repeatable local database drill, including the checked rows and permissions, see the [synthetic restore rehearsal](docs/quality/restore-rehearsal.md).

1. In the isolated test stack, run the full [integration suite](tests/integration/README.md). Apply new migrations first in staging and run the matching preview. Review database advisors and smoke-test sign-in, membership review, guardian signing and withdrawal, and gallery publication/unpublication.
2. For production, verify the linked project and Vercel target, record the current deployment SHA and backup timestamp in the club vault, then run `pnpm exec supabase db push --linked --dry-run`. Compare the list with the PR before applying. The handoff app build checks for the corresponding schema RPC before production deploys. Trigger a new deployment after applying the migrations if a build was already blocked.
3. Check pending registration notifications, Resend sender and webhooks, and the guardian receipt queue after deploy. Guardians receive a fresh copy link from profile → Guardian permission. If the worker secret rotates while a receipt is in flight, reissue the link after the delivery state settles. Review access to historical guardian-path analytics and remove retained data where supported. Reissue exposed open links as needed. Check cached delivery of previously public Storage URLs with a controlled fixture.
4. For an app regression, roll back to the most recent app version compatible with the applied schema. For data damage, stop the affected writes. First prepare an access-controlled restore target isolated from production ingress and outbound delivery, including database Cron/Vault jobs and webhooks. Restore there using test-only provider configuration and captured mail for rehearsal. Use the provider's backup/PITR or the club's encrypted database backup. Restore Storage files from the separate media backup, then reconcile object keys against gallery metadata. Recreate project-level Auth and redirect settings, OAuth credentials, Vercel environment variables, Resend and Stripe webhooks, and Vault/Cron from club-owned access. Compare row counts, waiver and membership evidence, and storage checksums before switching traffic. Keep a record of the rehearsal and time to restore.
5. Rehearse with the incoming maintainer in the isolated environment. Record the rehearsal in the private transfer record.

Check a restored gallery object against its saved checksum and confirm the private bucket still enforces visibility. Record the source recovery point, last restored transaction time and elapsed recovery time in the vault. The club can use those observations to choose a tolerable data-loss window and downtime. Supabase database backups contain Storage metadata; object contents need their own copy. [Supabase backup scope and restore](https://supabase.com/docs/guides/platform/backups)

## Operational metrics

An officer with `analytics.read` can use the counters in `/admin/analytics` without exporting member records. Record the observation date, selected range and visibility scope with each figure. The date filters have a lower bound. The term uses its start date when an active term exists, and the 30- and 90-day options use a rolling start.

| Officer question | Measure and scope |
| --- | --- |
| How many accounts exist? | **Accounts** counts current Auth users once each across all dates. A person who links multiple sign-in providers still has one account. |
| How many members have active access? | **Active members** counts distinct unrestricted accounts with a currently valid entitlement or access override. **Payment-backed** counts the subset with a current paid entitlement. Provisional access is excluded. |
| How many applications and dues payments were recorded? | **Applications** counts application records by creation date. **Confirmed dues** counts Zelle records currently marked confirmed, by review date. Its dollar figure sums their recorded amounts. |
| How many trips appear on the schedule? | **Trips** counts visible trip records by scheduled start, including future trips and all lifecycle states. The lifecycle breakdown separates published, canceled and archived trips. A published trip is evidence of scheduling; attendance requires separate evidence. |
| How many seats are confirmed? | **Going** on an authorized trip roster is the current confirmed seat count for that trip. Offers, waitlist places and unfinished forms have separate counts. These snapshots cannot establish lifetime registrations or unique participants across trips. |
| How much work did officers record? | The activity history’s **matching entries** counts audit entries for the chosen action and UTC dates. One workflow can create multiple entries. The overview’s pending actions are current queue items. |

For public use, obtain officer approval for a dated, club-wide figure. Copy only the agreed total and definition. Keep rosters, activity-history rows, officer names, financial details and small subgroup breakdowns in the private dashboard. No production member totals or error rates were collected for this review. [Aggregate query](supabase/migrations/20261105130001_reconcile_security_fixes.sql) · [Membership definitions](supabase/migrations/20261105090001_admin_aggregate_reads.sql) · [Authorization and scale fixtures](tests/admin-aggregates.sql)
