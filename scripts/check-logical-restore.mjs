import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import {
  container,
  createEmptyLocalDatabase,
  createLocalDatabase,
  dropLocalDatabase,
  sql,
} from './local-database.mjs'

const expectedRows = [
  ['auth.users', 1],
  ['public.profiles', 1],
  ['public.membership_applications', 1],
  ['public.memberships', 1],
  ['public.account_age_declarations', 1],
  ['public.trips', 2],
]

function fingerprints(database) {
  return expectedRows.map(([table, expected]) => {
    // Sorted JSON includes every column, including preserved IDs and timestamps.
    const result = sql(
      `select count(*), encode(sha256(convert_to(jsonb_agg(to_jsonb(r) order by to_jsonb(r))::text, 'UTF8')), 'hex')
       from ${table} r`,
      database,
    )
    const [count, digest] = result.split('|')
    assert.equal(Number(count), expected, `unexpected row count in ${table}`)
    assert.match(digest, /^[0-9a-f]{64}$/)
    return digest
  })
}

const { database: source } = createLocalDatabase()
try {
  assert.equal(sql('select count(*) from auth.users', source), '0')
  assert.equal(sql('select count(*) from public.trips', source), '0')
  sql(
    `
    begin;
    insert into public.club_admin_settings(id) values (true) on conflict do nothing;
    select set_config('request.jwt.claim.role', 'service_role', true);
    do $$
    declare applicant uuid := gen_random_uuid();
    begin
      insert into auth.users(id,email) values(applicant, 'restore@example.test');
      perform public.submit_membership_signup(applicant, 'Synthetic Applicant',
        'restore@example.test', 'adult', false, '["Hiking"]', null, false);
      insert into public.trips(title,starts_at,ends_at,visibility,created_by)
      values ('Synthetic open hike',now() + interval '1 day',now() + interval '2 days','public',applicant),
             ('Synthetic leaders hike',now() + interval '3 days',now() + interval '4 days','leaders',applicant);
    end $$;
    commit;
  `,
    source,
  )
  const expected = fingerprints(source)
  const target = createEmptyLocalDatabase()
  try {
    const started = performance.now()
    const archive = execFileSync(
      'docker',
      [
        'exec',
        container,
        'pg_dump',
        '-U',
        'supabase_admin',
        '-d',
        source,
        '--format=custom',
      ],
      { maxBuffer: 32 * 1024 * 1024 },
    )
    execFileSync(
      'docker',
      [
        'exec',
        '-i',
        container,
        'pg_restore',
        '-U',
        'supabase_admin',
        '-d',
        target,
        '--exit-on-error',
        '--single-transaction',
      ],
      { input: archive },
    )
    const seconds = (performance.now() - started) / 1000
    assert.deepEqual(fingerprints(target), expected)
    assert.equal(
      sql('set role anon; select title from public.trips', target),
      'Synthetic open hike',
    )
    assert.equal(
      sql(
        "select has_function_privilege('anon', 'public.submit_membership_signup(uuid,text,text,public.membership_age_status,boolean,text,text,boolean)', 'execute')",
        target,
      ),
      'f',
    )
    console.log(
      `Verified ${expected.length} table fingerprints and 2 anonymous permission checks. Archive ${archive.length} bytes. Dump and restore ${seconds.toFixed(2)} s.`,
    )
  } finally {
    dropLocalDatabase(target)
  }
} finally {
  dropLocalDatabase(source)
}
