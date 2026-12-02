# Local development

Use Node 22.18 or newer on the 22 line, or a newer LTS release, and the pnpm version pinned in [package.json](../package.json).

```sh
pnpm install --frozen-lockfile
pnpm test
```

Start Docker and run `pnpm setup:integration`, then `node tests/registration/start-app.mjs`. Open `http://127.0.0.1:3140`. This launcher uses the local sandbox and disables checkout and provider email. See the [integration guide](../tests/integration/README.md) for browser tests, Mailpit, and generated database types.

For your own isolated development project, configure `.env.local` and run `pnpm dev`.

| Variable | Use |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Development Supabase project |
| `SUPABASE_SECRET_KEY` | Server-only Supabase key |
| `NEXT_PUBLIC_SITE_URL` | App origin, including the local port, for auth and email links |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Public CAPTCHA key matched to this environment |
| `NEXT_PUBLIC_DISCORD_INVITE_URL` and `NEXT_PUBLIC_INSTAGRAM_URL` | Public links required for production builds |
| `AUTH_EMAIL_DELIVERY_VERIFIED` | Production sign-off after [auth delivery checks](../AUTH_RUNBOOK.md) |
| `MEMBERSHIP_CHECKOUT_ENABLED` and `STRIPE_LIVE_MODE` | Keep both `false` for development and the current Zelle flow |

## Checks

Run `pnpm typecheck`, `pnpm check`, `pnpm test`, and `pnpm build`. Git hooks are installed by `pnpm prepare`. See [CI](../.github/workflows/ci.yml) for the full suite.

For the optional Stripe sandbox check, set `STRIPE_SANDBOX_SECRET_KEY` and `STRIPE_SANDBOX_MEMBERSHIP_PRICE_ID` in the ignored `.env.stripe-sandbox.local` file. `pnpm test:stripe:sandbox` creates and expires an unpaid test Session. [Checkout release criteria](../RUNBOOK.md#7-future-stripe-release-gate)

## Reproduce the database locally

`pnpm test:db:replay` and `pnpm test:registration:db` use disposable databases in the dedicated integration container. They verify and install the checksummed [baseline](../supabase/baseline.json), then apply later migrations. The earliest migrations depend on tables from that checkpoint, so a bare `supabase db reset` is insufficient. Keep applied migrations and the baseline intact. Use new migrations for changes. Use the baseline only for local reconstruction.

## Linked projects and deployment

Use `pnpm exec supabase` and a saved club-controlled login. Avoid `SUPABASE_ACCESS_TOKEN` in env files because it overrides the saved account. Link the intended project, run `pnpm supabase:check-link` against the configured app URL, then inspect the migration list. If the checkout is linked elsewhere, unlink it first. Repair migration history only after verifying the exact schema change already exists. One operator applies hosted migrations at a time. [Release and recovery](../RUNBOOK.md#migration-backed-releases-and-recovery)
