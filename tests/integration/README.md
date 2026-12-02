# Local integration tests

Install with `pnpm install --frozen-lockfile` and start Docker.

```sh
pnpm setup:integration
pnpm db:types --check
pnpm test:db:replay
pnpm test:registration:db
pnpm test:registration:contacts
pnpm exec playwright install chromium webkit
pnpm test:auth:services
pnpm test:auth:integration
pnpm test:registration:browser
pnpm test:forms:browser
```

The dedicated `mtn-handoff-integration` stack uses ports 55621 for the API, 55622 for Postgres, and 55624 for Mailpit. It rebuilds from the checksummed baseline and subsequent migrations. Use synthetic accounts and run the browser suites sequentially. Screenshots are written to separate folders under `test-results/`. Keep traces and captured mail private. [Hosted auth checks](../../AUTH_RUNBOOK.md#verify-changes)

After changing migrations, rebuild the disposable integration stack and regenerate its types. These commands discard that stack’s local fixtures.

```sh
pnpm exec supabase stop --workdir tests/integration --no-backup
pnpm setup:integration
pnpm db:types
```
