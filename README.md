# UNLV Mountain Club · A trip from draft to waitlist

Follow a trip from the organizer’s desk to a participant’s phone. The first example uses the app’s form preview. The registration and roster screens come from a second, one-seat trip with three synthetic accounts in a local Supabase database. You can view everything here without signing in.

[Download the walkthrough for offline viewing](https://github.com/danielbuva/mtn-club/raw/refs/heads/reviewer-walkthrough/walkthrough.html)

[Open the hosted walkthrough, architecture diagram and registration state machine](https://danielvaldecantos.com/mountain-club.html)

## Plan an outing

An organizer starts with a title, activities and whether this is an official club trip. Later steps collect the time zone, meeting place, risks, capacity and registration window. At review, the organizer can jump straight back to the section that needs a correction. “Sunrise at Calico Tanks” is the fixed example in the form preview.

![Plan a trip in the desktop form preview, with Official club trip selected and Sunrise at Calico Tanks in the title field.](plan-a-trip.png)

Trip-specific questions can branch. A participant who can drive can report available passenger seats. Someone requesting a ride skips that question. The form keeps the seat count if the participant changes their answer and comes back. [Watch the nine-second silent recording (MP4)](https://github.com/danielbuva/mtn-club/raw/refs/heads/reviewer-walkthrough/transportation.mp4) · [Read the browser test](https://github.com/danielbuva/mtn-club/blob/2a53129ece296e2cf56fc35a6a5e1850e82888d0/tests/forms/showroom.spec.ts)

## Save a place in the workflow

For the one-seat test trip, choosing **Going** opens a prompt with a Pacific-time deadline. The participant saves the form, returns from the trip page and recovers their previous answer. After completing the required steps, they receive a confirmation. The second participant completes the same form and joins the waitlist.

![On a phone, Finish signing up offers Complete form and Save for later.](finish-signup.png)
![After the form is submitted, the member sees You’re confirmed and can review the answers.](confirmed.png)

## Fill the seat that opened

The first participant cancels and the organizer offers the seat to the waitlisted participant. The fixture expires that offer and verifies that the participant returns to the waitlist. Here the organizer has offered the seat again. The roster shows one seat offered and zero people confirmed. The participant accepts and sees the trip in **My trips**.

![Organizer roster for a one-seat fixture showing zero going, one seat offered and the synthetic participant marked Seat offered.](seat-offer.png)

Two signed-in browser sessions request the same roster export. The authorized organizer receives a CSV. The participant receives HTTP 403. [Registration and export assertions](https://github.com/danielbuva/mtn-club/blob/2a53129ece296e2cf56fc35a6a5e1850e82888d0/tests/registration/browser/registration.spec.ts)

The screenshots and recording were captured on December 1, 2026, using local fixtures. For the source application and installation instructions, see the [application repository](https://github.com/danielbuva/mtn-club/tree/main).
