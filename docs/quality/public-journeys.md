# Public journeys and membership recovery

Observed December 1, 2026 with signed-out Chromium. Production observations used the public website at 390 × 844 and 1440 × 900 CSS pixels. Local form and failure tests used synthetic inputs and a loopback API.

| Journey | Browser evidence |
| --- | --- |
| Find the club | From the cover, three Tab presses reached **Welcome** at both sizes. Enter opened the welcome page. |
| Become a member | **Become a Member** opened the membership application. **Sign in first** carried `/membership-sign-up` as the return destination. |
| Create a free account | **Create an account** on the Join page opened the signup form with the labeled confirmation password field. Production checks ended before submission. |
| Find trips | **Trip schedule** → **See all trips and events** → **Past trips** reached the past list. The selected filter exposed `aria-current="page"`. |
| Retry a failed membership application | In the original local build, submitting without a selected activity displayed the error and cleared the contact email. The regression test now checks the email, name, age selection, dues selection and note after rejection, plus keyboard focus on a repeated error. Successful submissions continue to leave the form. |
| Recover the trip schedule | A loopback fixture delayed the official trip query by 2.5 seconds and then returned an error. The mobile page exposed **Loading official trips**, then **Reload schedule**. Changing the fixture to an empty result and pressing Enter on that link produced the empty schedule message. |

## Accessibility measurements

The route sample was `/`, `/welcome`, `/join`, `/schedule`, `/trips`, `/membership-sign-up` and `/auth/sign-up`. axe-core 4.11.0 scanned each route in the default light theme at both viewport sizes. Counts below are affected DOM elements per viewport. The local comparison used the same browser and viewports with empty trip data. Third-party challenge frames were outside the local comparison.

| Route | Production observation | Local build after changes |
| --- | --- | --- |
| Home | Three elements outside landmarks. The document had zero main landmarks and zero level-one headings. | One main landmark and a level-one club heading. Zero reported violations. |
| Welcome | Four low-contrast elements. The membership note measured 4.49∶1. The disclosure label and two legal links measured 4.24∶1. | Zero reported violations. |
| Membership signup | Email signup divider measured 3.67∶1 in light mode. A separate dark-mode check at 390 px measured 1.03∶1. | Zero reported contrast violations in both sampled themes. |
| Join, schedule, trips and account signup | Zero reported violations in the light-mode sample. | Zero reported violations in the light-mode sample. |

These runs cover rendered states in Chromium. Screen-reader announcements, iOS Safari behavior and comprehension still need human evaluation. The lab samples do not measure how often real people complete a journey.

## Repeat the checks

- Run `pnpm exec playwright test tests/browser/membership-retry.spec.ts tests/browser/announcements.spec.ts tests/browser/more-navigation.spec.ts` from the repository root. The configuration starts its own app and mock services. The tests cover retained answers, homepage landmarks and layout, mobile menu navigation, Escape and focus restoration.
- To repeat the route scan, visit the seven paths in a fresh Chromium profile at each listed viewport. After the page and its controls appear, run axe-core 4.11.0 with its default rules. In a development build exclude the Next.js developer toolbar (`nextjs-portal`). Count `violations[].nodes.length` for each rule. For the dark-mode check, select the site's dark theme before reloading.
- The real-service [membership browser test](../../tests/integration/browser/signup-membership.spec.ts) exercises the synthetic signup, local confirmation and return to membership status. Its [setup instructions](../../tests/integration/README.md) cover the isolated database and mail inbox.
