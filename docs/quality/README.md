# Verification and follow-ups

Run the [integration suite](../../tests/integration/README.md) for synthetic authentication, payment review, registration, and form journeys. [GitHub Actions](https://github.com/danielbuva/mtn-club/actions) records the result for each commit.

- The registration tests cover competing seat requests, retries, offers, expiry, guardian signing, and organizer-only exports. [Case study](../engineering-case-study.md)
- Public smoke checks cover the home page, schedule, membership form, and sitemap. [Production measurements](performance.md)
- The local restore script verifies restored records and access rules in disposable databases. Hosted recovery remains unverified. [Recovery procedure](../../RUNBOOK.md#migration-backed-releases-and-recovery)

## Open follow-ups

| Item | Needed |
| --- | --- |
| Officer handoff | Designate a successor and verify their independent access. [Handoff](../../RUNBOOK.md#10-leadership-transfer) |
| Hosted database recovery | Deferred until a backup archive and isolated restore target are available. |
| Hosted delivery and webhooks | Run a synthetic test in an approved environment. Hosted preview is paused. |
