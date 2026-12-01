# A trip from draft to waitlist

Follow a trip from the organizer’s desk to a participant’s phone. The first example uses the app’s form preview. The registration and roster screens come from a second, one-seat trip with three synthetic accounts in a local Supabase database. You can view everything here without signing in.

Share the public walkthrough with reviewers. Its independent Git history contains the curated media, an offline copy and a setting that disables preview deployment on that branch. [Reviewer walkthrough](https://github.com/danielbuva/mtn-club/tree/reviewer-walkthrough)

## Plan an outing

An organizer starts with a title, activities and whether this is an official club trip. Later steps collect the time zone, meeting place, risks, capacity and registration window. At review, the organizer can jump straight back to the section that needs a correction. “Sunrise at Calico Tanks” is the fixed example in the form preview.

![Plan a trip in the desktop form preview, with Official club trip selected and Sunrise at Calico Tanks in the title field.](plan-a-trip.png)

Trip-specific questions can branch. A participant who can drive can report available passenger seats. Someone requesting a ride skips that question. The form keeps the seat count if the participant changes their answer and comes back. [Watch the nine-second silent recording (MP4)](transportation.mp4) · [Read the browser test](../../tests/forms/showroom.spec.ts)

## Save a place in the workflow

For the one-seat test trip, choosing **Going** opens a prompt with a Pacific-time deadline. The participant saves the form, returns from the trip page and recovers their previous answer. After completing the required steps, they receive a confirmation. The second participant completes the same form and joins the waitlist.

![On a phone, Finish signing up offers Complete form and Save for later.](finish-signup.png)
![After the form is submitted, the member sees You’re confirmed and can review the answers.](confirmed.png)

## Fill the seat that opened

The first participant cancels and the organizer offers the seat to the waitlisted participant. The fixture expires that offer and verifies that the participant returns to the waitlist. Here the organizer has offered the seat again. The roster shows one seat offered and zero people confirmed. The participant accepts and sees the trip in **My trips**.

![Organizer roster for a one-seat fixture showing zero going, one seat offered and the synthetic participant marked Seat offered.](seat-offer.png)

Two signed-in browser sessions request the same roster export. The authorized organizer receives a CSV. The participant receives HTTP 403. [Registration and export assertions](../../tests/registration/browser/registration.spec.ts)

## Try the forms or replay the database workflow

Start in a fresh clone with Node 22.18 or newer on the 22.x line (or a newer LTS release), the pnpm version pinned in `package.json`, and Docker running. The local launcher checks the sandbox address and mail capture configuration before opening the app. These examples use local fixture accounts, disabled checkout and disabled trip email. [Integration setup and reset](../../tests/integration/README.md) · [Launcher configuration](../../tests/registration/start-app.mjs)

```sh
pnpm install --frozen-lockfile
pnpm setup:integration
node tests/registration/start-app.mjs
```

Open [the local form preview](http://127.0.0.1:3140/form-lab). Choose **Join a trip** to try the ride choices in the recording or **Plan a trip** to edit a draft. Under **Try a different situation**, turn on **Try an interrupted connection**, save a draft, then turn it off and retry. The preview simulates saves in the browser. Reload the page to reset it. [Form fixtures and save handlers](../../app/form-lab/showroom.tsx)

For the database-backed scenario, stop the preview server with Ctrl+C and run the following command sequence. Add `--headed` to the last command to watch the browsers. The test creates its own participants, organizer and trip.

```sh
pnpm exec playwright install chromium
pnpm test:registration:browser --grep 'register, waitlist, organizer offer'
```

The three registration screenshots are crops of the test’s `mtn-signup-dialog-mobile.png`, `mtn-registration-mobile.png` and `mtn-registration-roster.png` outputs under `test-results/`. The trip date is relative to each run. When refreshing the roster image, crop to the seat counts and status row above the expanded participant details. Only the curated media belongs in this walkthrough.
