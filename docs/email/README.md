# Email templates and broadcasts

Edit templates in `lib/email/` and run `node scripts/build-auth-emails.ts`. Install generated Auth templates from [supabase/templates](../../supabase/templates/) in Supabase. Install [broadcast templates](resend/) in Resend. Deploy new public email images before updating templates. [Authentication and SMTP](../../AUTH_RUNBOOK.md) · [Registration delivery](../../RSVP_RUNBOOK.md#environment-and-delivery-setup)

## Send a broadcast

1. Choose a template and fill its variables. Keep headlines at 45 characters or fewer and button labels at 22 or fewer. Use `<br><br>` between paragraphs and a 1068 × 600 JPEG under 200 KB.
2. Use the current consent-filtered audience for club news. Target an important trip update only to the affected attendees.
3. Send yourself a test and check the text, images, and links on your phone in both themes.
