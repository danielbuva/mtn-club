# Developing UNLV Mountain Club

## First run with local services

Use Node 22.18 or newer on the 22.x line, or a newer LTS release. The tests import TypeScript directly using Node’s built-in type stripping. Install the pinned pnpm version and Docker for the integration suite. [Package versions](../package.json) · [Node TypeScript support](https://nodejs.org/download/release/v22.18.0/docs/api/typescript.html)

Run the following commands in a fresh checkout.

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm setup:integration
node tests/registration/start-app.mjs
```

Open http://127.0.0.1:3140. The existing registration browser launcher uses the dedicated local stack, sets the site origin to loopback, and disables checkout and provider delivery. It starts a development server until interrupted with Ctrl-C. A fresh stack contains reference settings and starts with zero member accounts and trips. The acceptance suites provision the synthetic users, trips and roles needed to exercise protected screens. Auth emails arrive in local Mailpit. Guardian messages use an explicit local Mailpit configuration for synthetic recipients and are kept out of console output. See the [guardian email instructions](../ANNUAL_WAIVER_RUNBOOK.md#guardian-process) before testing that flow. Keep captured mail and browser traces private since they can contain links and codes. [Launcher](../tests/registration/start-app.mjs) · [Integration tests and local ports](../tests/integration/README.md)

For normal development, run `pnpm dev` and open http://localhost:3000. Configure this in an untracked `.env.local` with development-only Supabase values. Use the app's actual origin for `NEXT_PUBLIC_SITE_URL` so auth links return to the same environment.

| Setting | Use |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase URL and publishable credential for this environment |
| `SUPABASE_SECRET_KEY` | Server-only credential for privileged operations |
| `NEXT_PUBLIC_SITE_URL` | App origin for links and redirects |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Public CAPTCHA site key. The local acceptance launcher supplies the test key. |
| `NEXT_PUBLIC_DISCORD_INVITE_URL`, `NEXT_PUBLIC_INSTAGRAM_URL` | HTTPS links used in the public interface and required for a production build |
| `AUTH_EMAIL_DELIVERY_VERIFIED` | Production sign-off after the auth release checks pass |
| `MEMBERSHIP_CHECKOUT_ENABLED`, `STRIPE_LIVE_MODE` | Set both to `false` for current dues and development |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_MEMBERSHIP_PRICE_ID` | Server-only settings for the gated Stripe integration |

The canonical production origin is https://unlvmountainclub.com. Development and preview use separate Supabase resources from production. The auth runbook covers provider redirects, Turnstile, branded email templates and delivery sign-off. The registration runbook covers its own worker and sender settings. [Auth setup](../AUTH_RUNBOOK.md) · [Registration setup](../RSVP_RUNBOOK.md) · [Environments and checkout gates](../RUNBOOK.md#3-deployments-and-environments)

## Common commands

| Command | Purpose |
| --- | --- |
| `pnpm typecheck`, `pnpm check`, `pnpm test` | Next route types and strict TypeScript, Biome formatting and linting, Node unit tests |
| `pnpm build`, `pnpm start` | Build and serve production output with this environment's config |
| `pnpm test:auth:browser` | Exercise auth and public browser behavior against the mock service |
| `pnpm test:auth:services`, `pnpm test:auth:integration` | Verify local Supabase Auth and exercise the actual browser redirects and sessions |
| `pnpm test:registration:browser`, `pnpm test:forms:browser` | Run registration, organizer and form journeys with local fixtures |
| `pnpm test:admin:production` | Operator-only read-only schema, role-assignment, active-term and anonymous visibility checks against the configured project |
| `pnpm supabase:check-link` | Verify the linked CLI target matches the project URL in `.env.local` |
| `pnpm test:membership:sandbox` | Verify provisional and full membership, member writes and guardian gating through local Supabase Auth and the Data API |
| `pnpm generate:fair-qr <production-url>` | Generate the two print candidates in the fair release runbook |

Install the Playwright browser engines before running a browser suite. Run the real-service browser suites sequentially. The [integration guide](../tests/integration/README.md) lists the full commands, including schema type generation and the clean sandbox rebuild procedure.

For the optional Stripe provider check, place a test-mode server key in `STRIPE_SANDBOX_SECRET_KEY` and the sandbox price in `STRIPE_SANDBOX_MEMBERSHIP_PRICE_ID` in the ignored `.env.stripe-sandbox.local` file. `pnpm test:stripe:sandbox` creates and expires one unpaid test Checkout Session. The local membership and browser suites use no Stripe account.

## Reproduce the database locally

The earliest tracked migration assumes that application tables already exist. The baseline manifest pins a schema-only snapshot, the required reference catalogs and the 30 migrations covered through `202609030001_admin_production_hardening.sql`. The replay script verifies the checksums and applies every later migration in order, including bootstrap reconciliation. A fresh reconstruction uses this plan. [Manifest](../supabase/baseline.json) · [Replay implementation](../scripts/database-baseline.mjs)

```sh
pnpm setup:integration
pnpm test:db:replay
pnpm test:registration:db
```

The last two commands create separate temporary databases inside `supabase_db_mtn-handoff-integration`. They start with platform schema definitions from the local container, install the checkpoint and later migrations, and drop each temporary database when finished. The standalone replay checks for an empty user/trip/role-assignment population, the reference admin role and the waiver RPC. The registration suite adds its own fixtures. [Local database harness](../scripts/local-database.mjs) · [Replay assertions](../scripts/check-database-replay.mjs)

Use new migrations for schema changes. Preserve the pinned snapshot, reference data and applied migration files. A bare `supabase db reset` misses the historical schema. The checkpoint is exclusively for local reconstruction. In `supabase/config.toml`, auth template paths resolve from the project root and the empty seed file path resolves from `supabase/`. [Path regression tests](../tests/database-baseline.test.mjs)

## Linked projects and deployment

Use the CLI pinned by pnpm. An operator with club-controlled Supabase access logs in through the CLI's saved login. Keep access tokens out of env files. A separate GitHub login can manage the repository.

```sh
pnpm exec supabase login
pnpm exec supabase link --project-ref "YOUR_PROJECT_REF"
pnpm supabase:check-link
pnpm exec supabase migration list
```

Replace `YOUR_PROJECT_REF` with the target ref before running the link command. If the checkout is already linked to another project, unlink it first. Compare the intended environment, linked ref and configured Supabase hostname. One operator at a time applies migrations. History repair requires verifying the exact schema changes of any manually applied migration first. Follow the [migration and recovery runbook](../RUNBOOK.md#migration-backed-releases-and-recovery) for staging, backups, dry runs, rollout and compatible rollback.

## Finding and contributing code

App routes live in `app/`. Shared UI is in `components/`, client hooks in `hooks/`, data access and domain rules in `lib/`, and static files in `public/`. Database policies and RPCs evolve in `supabase/migrations/`. Browser, SQL and unit regression tests are in `tests/`.

Use a scoped branch and a Conventional Commit. `pnpm install` runs `pnpm prepare` to install Lefthook in a Git checkout. A pre-commit hook checks staged files with Biome and a pre-push hook builds the app. Run `pnpm prepare` once if an older checkout predates the hooks. Include UI screenshots and update the relevant runbook when a change affects club operations. [Contributor guidelines](../AGENTS.md) · [CI workflow](../.github/workflows/ci.yml)
