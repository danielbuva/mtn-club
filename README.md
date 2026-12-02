# UNLV Mountain Club

The club uses this application to publish outings, collect membership applications and organize participation. A visitor can find the next meetup without an account. Members can register for a trip and check a waitlist offer. The officer running that trip can see who has a seat, who still needs to acknowledge the risks, and which emergency contacts to take into the field.

[Public club site](https://unlvmountainclub.com) · [Open the engineering walkthrough](https://danielvaldecantos.com/mountain-club.html) · [Engineering case study](docs/engineering-case-study.md) · [Quality measurements and backlog](docs/quality/README.md)

![Local one-seat trip roster showing a seat offered and zero members confirmed](docs/demo/seat-offer.png)

## From the involvement fair to a trip

| Who | What they can do |
| --- | --- |
| Visitor | Follow the fair QR code to `/welcome`, choose a community or membership path at `/join`, and browse the official schedule, guides and published gallery. |
| Member | Submit an application, report dues sent by Zelle, check membership status, save trip registration progress, sign an applicable waiver, and respond to a seat offer. |
| Guardian | Use a participant's invitation and an emailed code to review and sign the requested documents. A guardian can later retrieve a copy or withdraw consent. |
| Trip leader or officer | Publish an outing, manage its roster and waitlist, or review membership and guardian permission when their assigned capabilities allow it. |

## How it works

The Next.js App Router serves the public site, member forms and officer dashboard on Vercel. Supabase provides authentication, Postgres and gallery storage. React and Tailwind implement the shared interface. The diagram follows one trip registration from the member's browser to their status update.

```mermaid
flowchart LR
    subgraph vercel["Vercel · Next.js"]
        action["Registration Server Action"]
        worker["Notification worker route"]
    end
    subgraph supabase["Supabase"]
        database["Postgres"]
        cron["Scheduled retry or deadline"]
    end
    browser["Member browser"] -->|"Submit or retry"| action
    action <-->|"Member session, command and result"| database
    database -.->|"Wake on queued work"| worker
    cron -.->|"Wake when due"| worker
    worker -->|"Claim and record delivery"| database
    worker -.->|"Send eligible notice"| mail["Resend"]
```

Postgres decides seat allocation in a single transaction. A lost response can be retried, and in-app status remains available during a mail outage. Dues follow a separate path. An officer reconciles the member's Zelle claim and confirms the term. Online checkout is disabled. [Registration design and test evidence](docs/engineering-case-study.md#the-last-seat) · [Dues and release procedures](RUNBOOK.md)

## Run a local check

Use Node 22.18 or newer on the 22.x line, or a newer LTS release, with the pnpm version pinned in `package.json`. The unit tests need neither credentials nor a database.

```sh
pnpm install --frozen-lockfile
pnpm test
```

With Docker running, these commands reconstruct a disposable database and exercise registration, membership and permission boundaries with synthetic users.

```sh
pnpm setup:integration
pnpm test:db:replay
pnpm test:registration:db
```

For browser journeys, start with the [local integration guide](tests/integration/README.md). For a development server, environment configuration and an explanation of the schema checkpoint, see the [developer guide](docs/development.md).

## Operate and hand off the club

| Task | Where to start |
| --- | --- |
| Edit public pages, announcements, event schedules, gallery and cover content | [Content and membership operations](docs/content-operations.md) |
| Release the site, recover data, transfer access or interpret the officer dashboard | [Operations runbook](RUNBOOK.md) |
| Configure sign-in, recovery mail and verification | [Authentication runbook](AUTH_RUNBOOK.md) |
| Set up trip registration and handle a delayed offer email | [Trip registration runbook](RSVP_RUNBOOK.md) |
| Review waiver wording, publish a version or handle a withdrawal | [Annual waiver runbook](ANNUAL_WAIVER_RUNBOOK.md) |
| Change a form and check mobile, keyboard and validation behavior | [Form system](FORM_SYSTEM.md) |

<details>
<summary>Announcement publishing and first rollout</summary>

The body supports paragraphs, `## headings`, `- lists`, and
`[label](https://example.com)` links. HTML is escaped, and links are restricted to
HTTP(S) or local paths. Desktop/mobile card previews and a full-page preview use
the same components as the public routes. Card copy is limited to two lines per
section so long notices do not take over the homepage.

Migrations: `supabase/migrations/20260908193944_announcements.sql` and
`supabase/migrations/20260908200620_announcement_author.sql`.
New notices save the creating admin’s display name as their public byline.
Later edits preserve the original author; the first notice is credited to Dax Whitaker.
The optional, idempotent `supabase/seeds/first-announcement.sql` publishes Dax's
September 15, 2026 meeting notice through midnight that night in Pacific time.
The app works without seed data. This migration and first notice were applied to
both `mtnclub-auth-preview` and `mtnclub-webapp`; migration history is recorded in
both. Application deployments follow the main-branch Vercel workflow.

</details>
