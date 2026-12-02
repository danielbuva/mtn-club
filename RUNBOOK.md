# Club website operations

- Manage dues in [Membership operations](#8-membership-operations).
- Troubleshoot a problem in [Incident response](#9-incident-response).
- Give an incoming officer access using [Leadership transfer](#10-leadership-transfer).
- Follow [Deployments](#3-deployments-and-environments) and [Database recovery](#migration-backed-releases-and-recovery) for technical changes.

## Service access

| Service | What it controls |
| --- | --- |
| GitHub | Code, pull requests, and CI |
| Vercel | Deployments, runtime logs, environment variables, and DNS records |
| Supabase | Sign-in, database, storage, and registration jobs |
| Namecheap | Domain registration and renewal |
| Bitwarden | Club credentials and recovery information |
| Resend | Auth mail, registration delivery, and club broadcasts |
| Google, Discord, and Cloudflare | OAuth or Turnstile configuration |

## 3. Deployments and environments

Vercel deploys `main` to [production](https://unlvmountainclub.com). `unlvmountain.club` redirects there. Staging uses a separate Supabase project and an access-controlled Vercel preview. Check current preview availability before relying on a hosted test.

1. Wait for CI. Review changed routes and migrations. Run `pnpm test:admin:production` with the intended environment configured for read-only admin, term, and access checks.
2. Follow [Database release and recovery](#migration-backed-releases-and-recovery) for schema changes. Keep production settings and credentials scoped to production. [Environment variables](docs/development.md) · [Auth and email](AUTH_RUNBOOK.md)
3. Confirm Vercel serves the intended commit. Smoke-test the homepage, schedule, and membership form signed out. Use controlled accounts in an isolated environment for protected workflows. [Registration delivery and health](RSVP_RUNBOOK.md#notification-behavior-and-recovery)

## 6. Gallery operations

Use **Admin → Gallery** to upload, add alt text, link a trip, and publish or unpublish. The private bucket serves images through app visibility checks. JPEG, PNG, WebP, and AVIF files up to 10 MB are supported. Confirm permission to publish, check captions for private logistics, and use external links only for approved public media. The external host controls its copy.

## 7. Future Stripe release gate

Production dues use Zelle. Keep `MEMBERSHIP_CHECKOUT_ENABLED=false`. Keep the webhook active to reconcile existing sessions.

Before enabling Stripe, have the president and treasurer approve dues, eligibility, refunds, and notices. Verify club-controlled banking and payouts, test and live Prices, and the signed `/api/stripe/webhook`. Test payments, renewals, duplicates, failed delivery, refunds, disputes, and restricted accounts in the isolated environment. Require one approved live test purchase and full refund.

## 8. Membership operations

Use **Admin → Membership**. Verify the account, the Zelle payment in the club account, and the age or guardian requirements before confirming dues. Confirmation grants 12 calendar months. Ask for a payment record if you cannot reconcile a claim. Record an approved complimentary grant separately from payment.

A paid claim can allow provisional read access. Member-only trips and other member actions require full access. Minors need approved guardian consent, and a suspension or ban blocks access. Rejected claims go to Archive and can return after a new claim or an authorized reopen. [Waivers and guardian consent](ANNUAL_WAIVER_RUNBOOK.md)

## 9. Incident response

- **Site or sign-in failure.** Record the route, UTC time, and deployment. Check Vercel Runtime Logs and Supabase status for that interval. If a release caused the issue, restore a compatible deployment and repeat the affected check.
- **Registration or mail failure.** Check **Admin → Registration** for queue age and errors. Members can use **My trips** while waiting. [Worker recovery](RSVP_RUNBOOK.md#notification-behavior-and-recovery)
- **Payments.** Keep checkout closed during an incident. Leave the webhook active. Reconcile paid sessions, verified refunds, and disputes before resolving a case.
- **Exposed secret.** Rotate it at the provider, update Vercel and the club vault, then check for unexpected activity. Keep member records, links, and credential values out of public incident reports.

## 10. Leadership transfer

1. Record the current operator, backup officer, and recovery steps for each service in the club vault. Include mailbox access, the domain renewal date, and where to find the repository, Vercel project, and Supabase projects.
2. Give the incoming officer access through their own account wherever the service supports it. Share club recovery items through the private Bitwarden collection. Use the officer chat for this runbook link and access instructions.
3. In **Admin → Accounts**, open the successor’s account and choose **Make Super Admin**. Have them sign in independently and confirm access to Accounts and the protected role controls.
4. Have the incoming maintainer run the [integration suite](tests/integration/README.md), find the latest database backup, and identify a compatible deployment to roll back to. If transferring the GitHub repository, verify the target account can connect and deploy it under the intended Vercel plan before handing over production.
5. After the successor confirms access, review officer permissions and remove access that is no longer needed.

## Migration-backed releases and recovery

1. Run CI and rehearse the migration in an isolated environment. Preserve applied migrations and the local baseline. [Linked project checks](docs/development.md#linked-projects-and-deployment)
2. Record the production deployment and usable database recovery point privately. Confirm the CLI target with `pnpm supabase:check-link`. Run `pnpm exec supabase db push --linked --dry-run` and compare the pending migrations with the release. Have one operator apply them.
3. Verify the deployment and check the registration worker, mail, and guardian receipt queues. Record the last app deployment compatible with the applied schema.
4. For data damage, stop affected writes. Restore an approved backup into an access-controlled target isolated from production ingress, Cron jobs, Vault callbacks, and provider webhooks. Check Auth, row counts, permissions, membership, and waiver evidence. Record the recovery point and elapsed time privately. Recover gallery files separately if included in the drill. [Supabase backups](https://supabase.com/docs/guides/platform/backups)

For a local rehearsal with synthetic data, run `pnpm setup:integration` and then `node scripts/check-logical-restore.mjs`. It verifies table fingerprints and anonymous permissions in disposable databases.

## Operational metrics

**Accounts** counts each Auth account once. **Active members** counts unrestricted accounts with current access. **Payment-backed** is the subset with a current paid term. **Applications** use the creation date, and **confirmed dues** use the review date. **Trips** uses the scheduled start and includes future dates. **Going** on a roster counts currently confirmed seats.

Obtain officer approval before publishing dated club-wide totals. Keep roster and payment records private.
