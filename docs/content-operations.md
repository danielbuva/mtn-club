# Updating club content and membership

## Find the owner of an update

Officers use **Admin → Pages** to reach the tools for trips, notices, gallery and roster according to their capabilities. The page directory also identifies content that needs a code change. For dues/contact values, meetup copy, activity guide content or a cover edition, have the responsible officer confirm the wording, date and price before publishing. [Admin directory](../lib/admin/site-pages.ts) · [Contact and dues constants](../lib/constants.ts) · [Meetup copy](../lib/club-content.ts) · [Guide text](../app/%28reader%29/guides/guide-content.ts) · [Editorial editions](../lib/editorial/editions.ts) · [Cover editions](../lib/editorial/cover-editions.ts)

### Membership review

The membership queue includes accounts without a profile or application. An authorized reviewer can confirm dues, including payments the applicant has yet to report, or record a documented complimentary grant. Confirmation creates a 12-month term. A complimentary grant provides access without booking a payment. Applications identifying a minor still need guardian consent. Rejected reviews move into Archive. A new claim or an authorized reopen returns them to the active queue. The September 2026 membership changes span migrations `202609040001` through `202609040007`. [Membership operations](../RUNBOOK.md#8-membership-operations) · [Review regression cases](../tests/account-membership-review.sql)

An officer with `overview.read` can use full member content and participation tools. Their administrative actions are still capability-scoped. Suspension or a ban blocks access. Membership reporting uses membership grants, while the UI checks `membershipAccessLevel` for content access. [Admin access checks](../tests/admin-member-access.sql) · [Viewer access tests](../tests/viewer-access.test.mjs)

### Announcements

Use **Admin → Announcements** to prepare a homepage card and linked article. `announcements.read` permits list and preview. `announcements.manage` permits authoring, publication, archival and deletion. Super admins can adjust grants in Leadership & Access. The editor previews the same components that readers see.

Schedule times use America/Los_Angeles. The home card appears at the inclusive start time and is removed at the exclusive end time. When notices overlap, the latest start wins, followed by creation time and ID. An expired published article remains available at its slug. Drafts, archived notices and future notices are hidden by database policy. These checks run at request time.

Bodies accept paragraphs, second-level headings, lists, and HTTP(S) or local links. The editor escapes HTML. Card copy is limited to two lines per section. A new notice takes its public byline from the creating admin's display name. Editing preserves that credit. The repository includes the original notice as an optional historical seed. The announcement feature runs with an empty seed. [Scheduling migration](../supabase/migrations/20260908193944_announcements.sql) · [Author migration](../supabase/migrations/20260908200620_announcement_author.sql) · [Scheduling and editor tests](../tests/announcements.test.mjs)

The SQL scheduling and CRUD fixture requires a super-admin assignment. Run it with synthetic data in an isolated database. It rolls back its transaction. [SQL fixture](../tests/announcements.sql)

### Events, the official schedule and visibility

The official schedule reads public, official, published and canceled trips directly from the event records. It reflects edits to titles, dates, host credits and cancellation reasons. Archived, deleted and unofficial trips are omitted. The calendar also reads live events. Legacy Fall 2026 schedule links resolve to the current event and return a missing-page response when removed. Event mutations refresh affected views. Database failures have a retry state. [Schedule reader](../lib/events/official-schedule.ts) · [Schedule page](../app/%28landing%29/schedule/page.tsx)

Editing uses the stored event timezone, preserves unchanged timestamps down to the second, and reports registration deadline conflicts before saving. Server-side assignment loaders require the grants on `trip_leaders`, `trip_private` and `trip_tag_options`. [Date-edit tests](../tests/trip-edit-dates.test.mjs) · [Database editing tests](../tests/trip-editing.sql)

A leaders-only trip is visible to its assigned leaders and officers with `trips.read` or `trips.update` for that trip. A general membership, unrelated officer role, creator credit or past RSVP is insufficient. The public schedule, calendar, homepage and gallery exclude these records. The sitemap lists fixed public pages. [Visibility tests](../tests/trip-visibility.sql)

The visibility transition used `20261105010001` and `20261105010002` as separate transactions, followed by invalidating public trip caches. Older forms and drafts had stored “Leaders only” as `minimal`. The migration restricted all such rows to `leaders` because historical intent could not be recovered from the saved value. Have the responsible officer explicitly republish a legacy trip intended for the public. Review previously published gallery assets separately. The current gallery checks visibility before serving stored bytes. External hosts control copies published there. [Gallery operations](../RUNBOOK.md#6-gallery-operations) · [Private media regression](../tests/registration/browser/gallery-privacy.spec.ts)

### Waiver dates and trip risks

Annual waiver signing, guardian verification and trip coverage use the club's Pacific business date, including for a trip that displays another timezone. Signed records retain their original dates and evidence. See the annual waiver runbook before changing document wording, publishing a version or reviewing guardian consent. [Business-date migration](../supabase/migrations/20261105110001_annual_waiver_business_dates.sql) · [Waiver procedures](../ANNUAL_WAIVER_RUNBOOK.md)
