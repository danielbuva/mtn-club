// Server-side journey measurements against the disposable integration sandbox.
//
//   node scripts/perf/measure-server.mjs http://127.0.0.1:3140 [runs] [out.json]
//
// For every route and persona it records median time to first byte, median
// time to the last streamed byte, HTML bytes, and the number of SQL statements
// Postgres executed per page view (pg_stat_statements, which includes the
// statements GoTrue runs for each auth check). Run `node scripts/perf/seed.mjs`
// first. Only the localhost sandbox is accepted.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { createServerClient } from '@supabase/ssr'
import {
  captchaToken,
  password,
  status,
} from '../../tests/integration/auth-services.mjs'

const origin = process.argv[2] ?? 'http://127.0.0.1:3140'
const runs = Number(process.argv[3] ?? 7)
const out = process.argv[4]
const proxy = process.env.PERF_PROXY ?? 'http://127.0.0.1:55699'
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin))
  throw new Error('Measurements only run against a local server.')

const fixture = JSON.parse(
  readFileSync('test-results/perf-fixture.json', 'utf8'),
)

const psql = query =>
  execFileSync(
    'docker',
    [
      'exec',
      '-i',
      'supabase_db_mtn-handoff-integration',
      'psql',
      '-U',
      'supabase_admin',
      '-d',
      'postgres',
      '-X',
      '-qAt',
    ],
    { input: query, encoding: 'utf8' },
  ).trim()

async function cookiesFor(email) {
  const jar = new Map()
  const client = createServerClient(status.API_URL, status.ANON_KEY, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: cookies => {
        for (const { name, value } of cookies) jar.set(name, value)
      },
    },
  })
  const result = await client.auth.signInWithPassword({
    email,
    password,
    options: { captchaToken },
  })
  if (result.error) throw result.error
  return [...jar].map(([name, value]) => `${name}=${value}`).join('; ')
}

const trip = fixture.upcomingTripId
const journeys = {
  anonymous: [
    '/',
    '/schedule',
    '/trips',
    `/trips/${trip}`,
    '/calendar',
    '/announcements',
    '/gallery',
    '/team',
    '/about',
    '/membership',
    '/join',
    '/auth/login',
  ],
  member: [
    '/',
    '/trips',
    `/trips/${trip}`,
    `/trips/${trip}/rsvp`,
    '/calendar',
    '/membership',
    '/profile',
    '/profile/trips',
    '/profile/settings',
    '/about',
  ],
  officer: [
    '/admin',
    '/admin/trips',
    '/admin/membership',
    '/admin/accounts',
    '/admin/registration',
    `/admin/trips/${trip}/registrations`,
    `/trips/${trip}`,
    '/schedule',
  ],
}

async function timed(path, cookie) {
  const started = performance.now()
  const response = await fetch(origin + path, {
    redirect: 'manual',
    headers: cookie ? { cookie } : {},
  })
  let firstByte = 0
  let bytes = 0
  const reader = response.body.getReader()
  for (;;) {
    const { done, value } = await reader.read()
    if (!firstByte) firstByte = performance.now() - started
    if (done) break
    bytes += value.byteLength
  }
  return {
    status: response.status,
    ttfb: firstByte,
    total: performance.now() - started,
    bytes,
  }
}
const median = values => {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)]
}

const results = []
for (const [persona, paths] of Object.entries(journeys)) {
  const cookie =
    persona === 'anonymous'
      ? null
      : await cookiesFor(
          persona === 'member' ? fixture.member : fixture.officer,
        )
  for (const path of paths) {
    // Two warm-ups populate route and data caches the way returning traffic would.
    await timed(path, cookie)
    await timed(path, cookie)
    psql('select pg_stat_statements_reset();')
    await fetch(`${proxy}/__perf/reset`).catch(() => null)
    const samples = []
    for (let i = 0; i < runs; i++) samples.push(await timed(path, cookie))
    const statements = Number(
      psql(
        "select coalesce(sum(calls),0) from pg_stat_statements where query not ilike '%pg_stat_statements%'",
      ),
    )
    const api = await fetch(`${proxy}/__perf/stats`)
      .then(response => response.json())
      .catch(() => null)
    const perView = value => Math.round((value / runs) * 10) / 10
    const row = {
      persona,
      path: path.replace(trip, ':trip'),
      status: samples[0].status,
      ttfbMs: Math.round(median(samples.map(s => s.ttfb))),
      totalMs: Math.round(median(samples.map(s => s.total))),
      kb: Math.round(median(samples.map(s => s.bytes)) / 1024),
      sqlPerView: perView(statements),
      apiPerView: api ? perView(api.total) : null,
      authPerView: api ? perView(api.auth) : null,
    }
    results.push(row)
    console.log(
      `${persona.padEnd(9)} ${row.path.padEnd(34)} ${String(row.status).padEnd(4)} ttfb ${String(row.ttfbMs).padStart(5)}ms  total ${String(row.totalMs).padStart(5)}ms  ${String(row.kb).padStart(4)}KB  sql/view ${String(row.sqlPerView).padStart(4)}  api/view ${row.apiPerView} (auth ${row.authPerView})`,
    )
  }
}
if (out) writeFileSync(out, JSON.stringify(results, null, 2))
