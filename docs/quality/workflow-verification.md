# Workflow verification

On December 1, 2026, a clean local Supabase project passed the following checks. The checkout started at `2a53129`. The signup journey was rerun with the treasurer test, and all registration journeys were rerun with the electronic signing test. To keep an existing developer sandbox intact, the local run used a separately named Docker project and a different set of loopback ports. It loaded the repository’s reference catalogs, generated synthetic users and trips, and captured authentication mail in Mailpit. Checkout and provider email delivery were disabled.

| Journey | What the check demonstrated | Result |
| --- | --- | --- |
| Rebuild the database | The checksummed snapshot covered 30 migrations. Replaying the next 72 produced the expected annual-waiver RPC, the system role, and empty account, trip and role-assignment tables. Generated public database types matched the committed file. | 5 replay assertions passed. Type check passed. |
| Compete for a seat or change a registration | Twelve simultaneous requests for one seat, duplicate commands, competing offers, expiration and cancellation races. The same suite checked membership retries, scoped reads, evidence retention and transaction rollback. | 56 database tests passed. |
| Sign up, confirm, regain access | Supabase Auth handled confirmation, recovery, expiry and one-time use. Local email links survived scanner visits. A second browser confirmed the signup and completed the application. The applicant was denied access to officer membership review. A treasurer signed in, confirmed synthetic dues, and the applicant saw **Membership active**. | 10 Auth service tests and 2 Chromium journeys passed. |
| Organize and join a trip | A mobile participant confirmed, a second person waited, and an organizer offered the available seat. The organizer could export the roster. A participant received HTTP 403. Other journeys covered officer-assisted paper review, email preferences, gallery publication, draft resumption and cancellation. A synthetic guardian recovered from an incorrect email code, read the waiver, initialed and signed on the same device. The participant then saw the request awaiting officer review. | 9 real-session Chromium journeys passed. |
| Complete forms across devices | Required contacts, waiver autofill, keyboard navigation, small viewports, draft edits, exit handling and failure recovery. The form showroom supplies controlled states to the application components. | 1 contact validation test and 36 showroom tests passed across desktop Chromium, mobile Chromium and iPhone WebKit. |

## What changed

The previous signup test stopped at the submitted application. It now checks both actors’ screens through dues confirmation and verifies an ordinary applicant cannot open the officer queue. The fixture removes its synthetic payment evidence before deleting the test accounts, respecting the same foreign keys that protect retained records.

The previous main CI artifact contained 18 form-showroom PNGs. Each Playwright invocation cleared the common output directory, so the following form suite removed the registration screenshots. The integration suites now write to separate directories. After all three suites ran, the output contained nine registration, gallery and trip-lifecycle PNGs alongside the 18 form PNGs. The reviewer walkthrough uses a selection of the synthetic captures. [Previous CI run](https://github.com/danielbuva/mtn-club/actions/runs/46148620932) · [Reviewer walkthrough](../demo/README.md)

Browser launchers also explicitly disable external payments and email providers. A local check loaded a synthetic `.env.local` containing sentinel provider settings through the installed Next.js environment loader. The disabled settings took precedence.

## Reproduce and interpret

Use the documented local setup and run the suites against its dedicated project. The commands, ports, CAPTCHA test key, mail capture and clean-rebuild guidance are in the [integration guide](../../tests/integration/README.md).

These checks establish fixture outcomes and the behavior of the referenced revision. Production conversion rates, dues volume, payment-provider availability, external mail delivery and completion rates require separate evidence. [Authentication release checks](../../AUTH_RUNBOOK.md) · [Officer release checks](../../ADMIN_RELEASE.md)
