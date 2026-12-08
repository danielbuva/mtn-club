// Times the server half of a client navigation: the RSC payload request the
// router makes when a signed-in member opens a page.
//
//   node scripts/perf/measure-rsc.mjs http://127.0.0.1:3150 /trips/<id> [member|officer]
import { readFileSync } from 'node:fs'
import { createServerClient } from '@supabase/ssr'
import {
  captchaToken,
  password,
  status,
} from '../../tests/integration/auth-services.mjs'

const [origin, path, persona = 'member'] = process.argv.slice(2)
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin))
  throw new Error('Measurements only run against a local server.')
const fixture = JSON.parse(
  readFileSync('test-results/perf-fixture.json', 'utf8'),
)
const jar = new Map()
const client = createServerClient(status.API_URL, status.ANON_KEY, {
  cookies: {
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    setAll: cookies => {
      for (const { name, value } of cookies) jar.set(name, value)
    },
  },
})
const signIn = await client.auth.signInWithPassword({
  email: fixture[persona],
  password,
  options: { captchaToken },
})
if (signIn.error) throw signIn.error
const cookie = [...jar].map(([name, value]) => `${name}=${value}`).join('; ')
const samples = []
for (let i = 0; i < 9; i++) {
  const started = performance.now()
  const response = await fetch(origin + path, {
    headers: { cookie, rsc: '1' },
  })
  const reader = response.body.getReader()
  let first = 0
  let bytes = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (!first) first = performance.now() - started
    if (done) break
    bytes += value.byteLength
  }
  samples.push({ first, total: performance.now() - started, bytes })
}
samples.sort((a, b) => a.total - b.total)
const mid = samples[4]
console.log(
  `${path} rsc first byte ${Math.round(mid.first)}ms, complete ${Math.round(mid.total)}ms, ${Math.round(mid.bytes / 1024)}KB`,
)
