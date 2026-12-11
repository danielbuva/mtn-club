// Counts the background work one page load causes: RSC prefetches, prefetched
// bytes, and the Supabase calls those prefetches reach.
//
//   node scripts/perf/measure-prefetch.mjs http://127.0.0.1:3150
import { readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { createServerClient } from '@supabase/ssr'
import {
  captchaToken,
  password,
  status,
} from '../../tests/integration/auth-services.mjs'

const origin = process.argv[2] ?? 'http://127.0.0.1:3150'
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin))
  throw new Error('Only local pages are measured.')
const proxy = process.env.PERF_PROXY ?? 'http://127.0.0.1:55699'
const fixture = JSON.parse(
  readFileSync('test-results/perf-fixture.json', 'utf8'),
)
const trip = fixture.upcomingTripId
const journeys = {
  anonymous: ['/', '/schedule', '/trips', `/trips/${trip}`, '/calendar'],
  member: ['/', '/trips', `/trips/${trip}`, '/profile/trips', '/membership'],
  officer: ['/admin', '/admin/trips', '/admin/accounts', '/admin/membership'],
}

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
  return [...jar].map(([name, value]) => ({ name, value, url: origin }))
}

const browser = await chromium.launch()
for (const [persona, paths] of Object.entries(journeys)) {
  const cookies =
    persona === 'anonymous' ? [] : await cookiesFor(fixture[persona])
  for (const path of paths) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    })
    await context.addCookies(cookies)
    const page = await context.newPage()
    const prefetched = []
    const work = []
    page.on('response', response => {
      if (!/[?&]_rsc=/.test(response.url())) return
      work.push(
        response
          .body()
          .then(body =>
            prefetched.push({
              path: new URL(response.url()).pathname,
              bytes: body.length,
            }),
          )
          .catch(() => undefined),
      )
    })
    await fetch(`${proxy}/__perf/reset`)
    await page.goto(origin + path, { waitUntil: 'networkidle' })
    await page.waitForTimeout(2500)
    await Promise.all(work)
    const { total } = await (await fetch(`${proxy}/__perf/stats`)).json()
    const kb = prefetched.reduce((sum, row) => sum + row.bytes, 0) / 1024
    console.log(
      `${persona.padEnd(9)} ${path.replace(trip, ':trip').padEnd(16)} prefetches ${String(prefetched.length).padStart(3)}  ${String(Math.round(kb)).padStart(5)}KB  supabase calls ${total}`,
    )
    if (process.env.VERBOSE)
      for (const row of prefetched) console.log(`   ${row.bytes} ${row.path}`)
    await context.close()
  }
}
await browser.close()
