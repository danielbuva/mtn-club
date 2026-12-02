# Annual waivers and guardian consent

## Configure reviewed content

In **Admin → Registration**, draft the annual waiver with the sponsor, named activities, actual risks, and July 1–June 30 coverage. Review the completed document with UNLV before publishing and record the approval reference. The [UNLV waiver FAQ](https://www.unlv.edu/sites/default/files/media/document/2023-10/RSO-Liability-Waiver-FAQs-Sept2023.pdf) describes which recurring activities may share coverage. Confirm the guardian e-signing process with UNLV before calling it approved.

Publish a new version when the wording or activity scope changes. In each trip’s **Informed risks** editor, select its activities and enter the trip-specific risks. A participant must acknowledge the current disclosure even with a reusable annual signature. Missing disclosures block new registration. Trips outside the approved scope need a separate waiver process.

## Guardian process

1. A minor opens **Guardian permission** on the RSVP page or their profile. They can hand over their device or send an email invitation. The guardian verifies access to their own inbox and signs without an account.
2. An officer reviews **Admin → Membership → Guardian consent**. Check the guardian’s authority as required by the approved process. A previously verified, unchanged guardian can qualify for automatic acceptance unless special circumstances are flagged. The paper or assisted option is still available. Keep the signed paper document in restricted club storage and record its reference.
3. Approved annual signatures can cover later trips within the named activities and dates. Coverage ends by June 30 or the day before the participant turns 18. Membership approval also requires the applicable dues review.
4. Guardians can use their record link and a fresh code to retrieve a copy or withdraw. Withdrawal stops coverage and can pause minor membership access. Preserve the original signed evidence.

Invitations and codes use Resend immediately. Receipts and officer decisions use the [registration worker](RSVP_RUNBOOK.md#environment-and-delivery-setup). A participant can request another signed-copy link from **Guardian permission**.

For a local rehearsal, use the [integration stack](tests/integration/README.md) and `pnpm test:registration:browser --grep "same-device guardian"`. The harness uses loopback app and database origins, a synthetic `@example.test` address, and Mailpit via `GUARDIAN_TEST_MAILPIT_PORT=55624`.

## Preserve evidence

Signatures, consents, withdrawals, and risk acknowledgements retain the exact document or disclosure version. Add new versions or withdrawal records when updating. Completed trips retain their signed evidence, including legacy per-trip records. Use the club’s Pacific business date for annual coverage.
