# Synthetic database restore rehearsal

On December 1, 2026, a complete PostgreSQL logical backup from a newly populated local database restored into a second database created from `template0`. The restored membership application remained linked to its original account. Anonymous readers could see the public trip and could not see the leaders-only trip or execute the server-only membership submission function.

## Repeat locally

With Docker running and repository dependencies installed, run these commands from the repository root.

```sh
pnpm setup:integration
node scripts/check-logical-restore.mjs
```

The drill uses the repository's fixed local Supabase container. Its source is a new database populated by the checksummed schema replay, one synthetic account, one membership application and two synthetic trips. It verifies that the source began with zero users and trips. The archive stays in process memory. Both rehearsal databases are dropped on exit after a completed run or a failed assertion. [Rehearsal script](../../scripts/check-logical-restore.mjs) · [Replay helper](../../scripts/local-database.mjs)

## What survived

| Check | Result on the restored target |
| --- | --- |
| Rows and relationships | All-column SHA-256 fingerprints matched for Auth users, profiles, membership applications, memberships, age declarations and trips. The six tables contained seven fixture rows in total. IDs and timestamps contributed to each fingerprint. |
| Permissions | An anonymous query returned exactly the synthetic public trip. PostgreSQL denied the anonymous role execution privileges on the membership submission RPC. |
| Local timing | The final custom-format archive was 983,241 bytes. Dump plus single-transaction restore took 0.50 seconds on the local Postgres 17 stack. This interval excludes source creation, test assertions and cleanup. |

The target shared a local cluster with the source, so database roles and installed extension binaries already existed. The drill verifies database records and permissions. Hosted backups, point-in-time recovery, provisioning roles on a fresh cluster, Auth service login, signing keys, provider configuration and Storage object bytes still require separate checks. The club's actual recovery point and downtime depend on a rehearsal using its own recovery materials in an access-controlled environment. [Officer recovery procedure](../../RUNBOOK.md#migration-backed-releases-and-recovery) · [PostgreSQL dump scope](https://www.postgresql.org/docs/17/app-pgdump.html) · [Supabase backup scope](https://supabase.com/docs/guides/platform/backups)
