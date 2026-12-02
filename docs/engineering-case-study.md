# How trip registration allocates the last seat

The [walkthrough](https://danielvaldecantos.com/mountain-club.html) shows the member and organizer flows with synthetic records.

## The last seat

A Server Action validates the request and calls Postgres with the member’s session. The database locks the account and trip, checks eligibility and capacity, and stores the result. Confirmed seats and unexpired offers count toward capacity. Retrying the same command returns its current result. A stale revision or a reused request ID with different input is rejected. [Server Actions](../lib/registration/actions.ts) · [Database commands](../supabase/migrations/202609040010_registration_commands.sql)

The event and its notification commit together. New jobs wake the worker, and Cron schedules retries and deadlines. The worker leases jobs, rechecks eligibility to send, and uses stable mail-provider idempotency keys. Members can check **My trips** during an outage. [Worker](../lib/registration/worker.ts) · [Operational recovery](../RSVP_RUNBOOK.md#notification-behavior-and-recovery)

## Waivers and permissions

Annual waivers apply to approved activities and dates. Trip risk disclosures can be revised, so a participant must acknowledge the version in effect for the trip. Guardian inbox verification and officer approval are separate. Scoped permissions protect rosters, and the database retains the versions of signed records and reviews. [Waivers](../ANNUAL_WAIVER_RUNBOOK.md) · [Scope tests](../tests/registration-authorization.sql)

## Evidence

Twelve simultaneous registration attempts for one seat confirmed one participant. The browser test also checks a seat offer and verifies that a participant cannot export the organizer’s roster. [Database concurrency test](../tests/registration/database.test.mjs) · [Browser test](../tests/registration/browser/registration.spec.ts) · [Production performance](quality/performance.md)
