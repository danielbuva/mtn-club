# UNLV Mountain Club

The club’s public site publishes outings and updates. Members apply, pay dues through Zelle, and register for trips. Officers review applications and manage waitlists, waivers, and rosters.

[Club website](https://unlvmountainclub.com) · [Engineering walkthrough](https://danielvaldecantos.com/mountain-club.html) · [Registration case study](docs/engineering-case-study.md)

Next.js serves the site on Vercel. Supabase provides Auth, Postgres, and Storage. Postgres checks eligibility and allocates seats in a transaction. Supabase Cron and a worker handle deadlines and Resend notifications.

## Start here

| Task | Guide |
| --- | --- |
| Run the site and tests locally | [Developer setup](docs/development.md) · [Integration tests](tests/integration/README.md) |
| Hand off access, release changes, or recover data | [Operations runbook](RUNBOOK.md) · [Leadership transfer](RUNBOOK.md#10-leadership-transfer) |
| Publish a trip, announcement, or gallery photo | [Content guide](docs/content-operations.md) |
| Manage dues, trip registration, or waivers | [Membership](RUNBOOK.md#8-membership-operations) · [Trip registration](RSVP_RUNBOOK.md) · [Waivers and guardian consent](ANNUAL_WAIVER_RUNBOOK.md) |
| Set up sign-in and email | [Auth and SMTP](AUTH_RUNBOOK.md) · [Email templates and broadcasts](docs/email/README.md) |
| Change a guided form | [Form system](FORM_SYSTEM.md) |
| Review measurements or open checks | [Verification and follow-ups](docs/quality/README.md) |
