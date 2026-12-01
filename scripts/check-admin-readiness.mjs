import assert from 'node:assert/strict'
import { createClient } from '@supabase/supabase-js'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL
const serviceKey =
  process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_KEY
const anonKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

assert.ok(url, 'NEXT_PUBLIC_SUPABASE_URL is required')
assert.ok(serviceKey, 'SUPABASE_SECRET_KEY is required')
assert.ok(anonKey, 'A Supabase publishable key is required')

const options = { auth: { autoRefreshToken: false, persistSession: false } }
const admin = createClient(url, serviceKey, options)
const anonymous = createClient(url, anonKey, options)

const requiredTables = [
  'admin_roles',
  'admin_capabilities',
  'admin_role_grants',
  'admin_user_roles',
  'admin_activity_events',
  'account_deletion_jobs',
  'club_terms',
  'club_admin_settings',
  'mailing_list_subscriptions',
  'membership_zelle_payments',
  'gallery_photos',
]

for (const table of requiredTables) {
  const { error } = await admin.from(table).select('*').limit(0)
  assert.ok(!error, `${table} is unavailable with the configured server key.`)
}

const schema = await admin.rpc('handoff_schema_ready', {}, { get: true })
assert.ok(
  !schema.error && schema.data === true,
  'The schema readiness check used by production builds failed. Verify the migration target.',
)

// A role assignment is unique per user and only one role can be super admin.
// Officers verify actual access (including restrictions and MFA) at handoff.
const assignments = await admin
  .from('admin_user_roles')
  .select('admin_roles!inner(is_super_admin)', { head: true, count: 'exact' })
  .eq('admin_roles.is_super_admin', true)
  .limit(0)
assert.ok(
  !assignments.error &&
    Number.isSafeInteger(assignments.count) &&
    assignments.count >= 2,
  'Check super-admin assignments in Admin → Accounts. Two officers need independent access.',
)

const term = await admin
  .from('club_terms')
  .select('*', { head: true, count: 'exact' })
  .eq('is_active', true)
assert.ok(
  !term.error && term.count === 1,
  'The database must contain one active club term for admin settings. Ask the database maintainer to review club_terms.',
)

for (const table of [
  'admin_user_roles',
  'admin_activity_events',
  'account_deletion_jobs',
  'membership_zelle_payments',
]) {
  // limit(0) keeps the body empty even if a policy accidentally grants access.
  // GET also preserves PostgREST's error code for permission-denied responses.
  const { count, error } = await anonymous
    .from(table)
    .select('*', { count: 'exact' })
    .limit(0)
  assert.ok(
    error ? error.code === '42501' : count === 0,
    `Anonymous visibility check failed for ${table}. Review the key, grants and policies.`,
  )
}

const deletions = await admin
  .from('account_deletion_jobs')
  .select('*', { head: true, count: 'exact' })
  .in('status', ['pending', 'auth_deleted', 'failed'])
assert.ok(
  !deletions.error && Number.isSafeInteger(deletions.count),
  'Account deletion queue status is unavailable.',
)
if (deletions.count > 0) {
  console.warn(
    'Review open account deletion jobs in the private admin dashboard.',
  )
}

console.log('Read-only admin checks passed.')
