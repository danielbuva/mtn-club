# When two members want the last seat

A UNLV Mountain Club trip may have fewer places than interested members. Some participants have already signed an annual waiver, others need a guardian, and the organizer may change the trip's risks after registration opens. A participant needs to know whether to show up. A leader needs a roster they can trust even if someone double-submits a form or never sees an email.

The [synthetic walkthrough](demo/README.md) shows the interface. Three implementation decisions explain what happens behind it.

## The last seat

A member's browser sends a command with a request ID and the registration revision it last saw. If the connection drops after submission, the browser retains the ID for the same input. The Server Action validates the payload and invokes a Postgres function with the member's session. The database takes account and trip locks, checks permissions, expires old offers, and counts both confirmed and offered seats. A matching retry returns the current snapshot. A stale action or a reused ID with different input receives an error. [Client retry logic](../lib/registration/use-registration-command.ts) · [Server Action](../lib/registration/actions.ts) · [Registration commands](../supabase/migrations/202609040010_registration_commands.sql)

This puts waiting on the particular trip being updated. It also gives the club one place to enforce capacity across an organizer offering a seat and a member trying to register. A database test starts twelve registrations against one remaining place and checks the confirmed count. Others submit the same command five times and race acceptance against cancellation. A real-session browser test follows a member through waitlisting, an organizer's offer and acceptance. [Concurrent database scenarios](../tests/registration/database.test.mjs) · [Browser journeys](../tests/registration/browser/registration.spec.ts)

A registration event and its queued notification commit together. A worker leases jobs, checks current preferences before sending and uses the job ID as the mail provider's idempotency key. During a delivery outage, the member can still check My trips. An officer can distinguish a failed send from an expired offer before deciding whether to retry. [Worker](../lib/registration/worker.ts) · [Delivery and retry policy](../RSVP_RUNBOOK.md#notification-behavior-and-recovery)

## Reusing a waiver when the trip changes

Returning members can reuse an annual signature when the published document covers the activities and dates of their next trip. They acknowledge that trip's risks separately. Changing the disclosure creates a revision. Withdrawal, replacement and guardian review have their own records, so an officer can determine which document and disclosure applied at the time of a trip. An inbox code verifies access to a guardian's email. The officer review records a separate decision about approval. [Annual document and review process](../ANNUAL_WAIVER_RUNBOOK.md) · [Guardian workflow tests](../tests/guardian-consent.sql)

An early version of annual coverage left some upcoming trips on the previous per-trip model. The migration checks both the start and end dates in the club's Pacific business calendar, the published waiver version and the activities named in the disclosure. It adopts the annual model for qualifying upcoming trips and still honors a signature collected for that same trip. This lets the club update the rule while preserving completed-trip records. [Transition logic](../supabase/migrations/20261121010001_adopt_annual_waiver_for_upcoming_trips.sql) · [Compatibility fixtures](../tests/annual-waiver-legacy-trips.sql)

## Keeping financial review separate from sign-in

A Supabase Auth account and a club membership have different lifetimes. After resolving the account, the signup action calls a server-only database function. It writes the application, profile, pending membership, payment claim where applicable, and mailing preference in a transaction. A completion marker lets a retry return an existing result and lets the function repair partially saved applications from an earlier implementation. Officers reconcile dues outside the application and record a decision. A complimentary grant has its own record, preserving the distinction between membership access and payment. [Signup action](../app/%28landing%29/membership-sign-up/actions.ts) · [Atomic signup](../supabase/migrations/20261105060001_atomic_membership_signup.sql) · [Rollback fixtures](../tests/membership-signup-rollback.sql) · [Officer review tests](../tests/account-membership-review.sql)

## Where authority lives

| Operation | Enforced boundary | Evidence |
| --- | --- | --- |
| Browse official events | An anonymous database client reads the public schedule. Leaders-only trips are restricted to assigned leaders or officers with the relevant trip access. | [Schedule query](../lib/events/official-schedule.ts), [visibility tests](../tests/trip-visibility.sql) |
| Inspect a roster | The server invokes the roster RPC with the viewer's session. The database enforces the trip management permission. | [Roster read](../lib/registration/server.ts), [authorization tests](../tests/registration-authorization.sql) |
| Review membership or administer content | Server pages resolve capability scopes for the signed-in officer. RPCs and row-level policies check the resource and operation. | [Admin context](../lib/admin/auth.ts), [database scope tests](../tests/admin-rls-resource-scopes.sql) |
| Fetch a stored gallery image | The route first reads visible metadata as the viewer. Only then does it download bytes from a private bucket with the server credential. The response disables caching. | [Media handler](../app/api/gallery/%5BphotoId%5D/route.ts), [publication lifecycle test](../tests/registration/browser/gallery-privacy.spec.ts) |

## What the measurements showed

- **Registration under contention.** The local database suite passed all 56 scenarios, including twelve simultaneous requests for one remaining seat. Exactly one seat was confirmed. All nine real-session registration browser journeys passed, including waitlist acceptance and same-device guardian signing after an incorrect email code. Its roster export returned a CSV to the organizer and HTTP 403 to a participant. [Workflow verification](quality/workflow-verification.md) · [Synthetic roster](demo/README.md#fill-the-seat-that-opened)
- **Mobile cover image transfer.** On the initial homepage visit, the cover carousel fetched six photos before the visitor advanced it. Loading later photos on demand reduced encoded cover-image response bodies from 822,340 bytes across six photos to 175,958 bytes for one photo (78.6%). Both measurements used a fresh local Chrome context at 412 × 823 CSS pixels and device pixel ratio 1.75. Field performance after deployment still needs measurement. [Comparison and reproduction steps](quality/performance.md)

## Release and evidence limits

The schema predates the oldest checked-in migrations. Local acceptance starts from a checksummed schema and reference catalog, then replays every later migration into a disposable database. PR checks run type checking, Biome, unit tests, a production build, replay and SQL checks, and browser suites against local services. A Vercel production build also checks auth configuration and the required handoff schema RPC. A deployment rollback therefore requires an app compatible with the already-applied schema. [Replay plan](../scripts/database-baseline.mjs) · [GitHub Actions workflow](../.github/workflows/ci.yml) · [Build gates](../next.config.ts) · [Recovery procedure](../RUNBOOK.md#migration-backed-releases-and-recovery)

The dated quality review identifies which journeys ran and where the measurements were taken. The officer dashboard computes aggregate membership and event measures inside Postgres. Public adoption counts, time saved and individual project responsibilities require separate confirmation from the club. Git history traces a change to a commit or PR. Design ownership, officer adoption and operational responsibility need the people involved to confirm them. [Quality review](quality/README.md) · [Aggregate definitions](../RUNBOOK.md#operational-metrics)

The club currently confirms dues through Zelle. Stripe checkout remains a future release decision with its own acceptance gates. University review of waiver wording and the guardian process belongs to club leadership. Local test results establish how the software behaves. Provider delivery, actual restore times and production field performance need their own operational evidence. [Checkout gates](../RUNBOOK.md#7-future-stripe-release-gate) · [Waiver release conditions](../ANNUAL_WAIVER_RUNBOOK.md)
