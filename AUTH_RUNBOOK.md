# Authentication and account email

## Configure Supabase and Vercel

Email/password, Google, and Discord are supported. Signups require email confirmation. Configure Supabase Auth with 12-character minimum passwords, no composition rules, six-digit codes valid for one hour, a 60-second resend interval, and manual identity linking. Existing shorter passwords remain valid for login.

1. Test changes in an isolated Supabase project. Use a separate managed Cloudflare Turnstile widget for each environment and allow only that environment’s hostnames.
2. Set `NEXT_PUBLIC_TURNSTILE_SITE_KEY` before building. Store the matching secret in **Supabase Auth → Bot and Abuse Protection**. Deploy compatible forms before changing global CAPTCHA settings.
3. Configure SMTP and the templates below. Verify real recovery and code delivery before setting `AUTH_EMAIL_DELIVERY_VERIFIED=true` in Vercel production. The production build checks this attestation and rejects known Turnstile test keys.
4. If a release breaks sign-in or recovery, restore compatible handlers and Auth configuration together. Run negative CAPTCHA checks and controlled recovery again. Use synthetic accounts only in an isolated environment.

## Redirect allowlists

Set the production Site URL to `https://unlvmountainclub.com`. Allow only `/auth/callback**`, `/auth/confirm**`, and `/auth/update-password**` under approved exact origins. Preview and local origins belong in their own Supabase projects. In the Google and Discord provider consoles, use the matching Supabase project’s `/auth/v1/callback` URL.

The application uses `returnTo` for site-relative destinations. Keep recovery links to the legacy update-password path working while valid links are outstanding.

## SMTP and templates

In Supabase SMTP, use `smtp.resend.com:465`, username `resend`, and a dedicated Resend sending key as the password. Use the verified club sender `auth@unlvmountainclub.com`. Keep SPF, DKIM, and DMARC valid and disable provider link tracking. Watch the sending quota before a signup drive. [Resend setup](https://resend.com/docs/send-with-supabase-smtp)

Edit the source in `lib/email/`, then run `node scripts/build-auth-emails.ts`. Deploy any new public email image before installing the generated templates from [supabase/templates](supabase/templates/). Map `confirmation.html` to Confirm signup, `recovery.html` to Reset password, and `verification-code.html` to Magic link. Enable the Password changed notification and use `password-changed.html`. [Other club emails](docs/email/README.md)

Recovery and signup senders must supply `/auth/confirm?flow=recovery&returnTo=...` or `/auth/confirm?flow=signup&returnTo=...` as the redirect. The templates append the token hash. Keep explicit confirmation so scanners cannot consume the token by opening the email. Legacy PKCE links use the original browser. Use the officer reset action for account recovery.

## Verify changes

- Check confirmation and recovery in a second browser. Verify scanner-style GET or HEAD keeps the link usable and expired or reused codes are rejected. Check actual delivered messages for branding, images, and direct links.
- Check Google and Discord sign-in, linking, and cancellation. Linking must preserve the signed-in account and membership. Resolve cross-account conflicts through verified officer support.
- Verify missing or invalid Turnstile tokens are rejected for email login, signup, recovery, verification, and resend. Check membership return links and officer resets.
- The email verification badge is informational. The app checks protected mailbox proof or a matching provider-verified email. Permissions depend on the authenticated account and grants.
- Keep tokens, codes, request query strings, and mail content out of logs and incident notes. Run [local Auth tests](tests/integration/README.md) with Mailpit.
