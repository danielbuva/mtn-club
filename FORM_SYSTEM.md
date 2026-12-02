# Guided forms

Open `/form-lab` in development or an available preview. It uses synthetic data, the live form components, and simulated saves.

## Composition

Use the primitives in [components/forms](components/forms/) for headings, progress, fields, and actions. Each flow owns its schema, branching, validation, and persistence. Continue is explicit. Back keeps answers. Validation focuses the first invalid field. Step navigation focuses the heading without opening the keyboard. Keep actions inline for long reading and review screens.

## Registration

Use `normalizeRegistrationValues()` for drafts, submissions, and updates. Strip inactive answers before saving. Turning off transportation collection omits the field and preserves earlier responses. Skipping an enabled transportation question saves `null`. Passenger seat counts exclude the driver. Keep attendee visibility and email preferences separate, and save them only on confirmation.

Reset temporary agreement if the waiver changes. Reading the document unlocks the signature fields. The explicit agreement, signature, and final submission record acceptance. Drafts never record consent. Preserve unsaved answers when background eligibility or server state refreshes.

## Verify form changes

Run `pnpm test:forms:browser` for the showroom and `pnpm test:registration:browser` for authenticated workflows. Follow the [integration guide](tests/integration/README.md). Check keyboard focus, validation, recovery, and narrow screens. Exercise real iOS or Android keyboards when changing mobile form behavior.
