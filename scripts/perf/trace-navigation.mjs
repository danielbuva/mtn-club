// Logs every request made between a click and the destination rendering, on
// the throttled mobile profile, for one client navigation.
//
//   node scripts/perf/trace-navigation.mjs http://127.0.0.1:3150 /trips '[aria-label^="Open details for"]' [member]
import { readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { createServerClient } from '@supabase/ssr'
import {
  captchaToken,
  password,
  status,
} from '../../tests/integration/auth-services.mjs'

const [origin, from, selector, persona] = process.argv.slice(2)
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin))
  throw new Error('Only local pages are traced.')
const fixture = JSON.parse(
  readFileSync('test-results/perf-fixture.json', 'utf8'),
)
const browser = await chromium.launch()
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
})
if (persona) {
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
    email: fixture[persona],
    password,
    options: { captchaToken },
  })
  if (result.error) throw result.error
  await context.addCookies(
    [...jar].map(([name, value]) => ({ name, value, url: origin })),
  )
}
const page = await context.newPage()
const cdp = await context.newCDPSession(page)
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
await cdp.send('Network.enable')
await cdp.send('Network.emulateNetworkConditions', {
  offline: false,
  latency: 40,
  downloadThroughput: (9 * 1024 * 1024) / 8,
  uploadThroughput: (1.5 * 1024 * 1024) / 8,
})
await page.addInitScript(() => {
  window.__longTasks = []
  new PerformanceObserver(list => {
    for (const entry of list.getEntries())
      window.__longTasks.push([entry.startTime, entry.duration])
  }).observe({ type: 'longtask', buffered: true })
})
await page.goto(origin + from, { waitUntil: 'networkidle' })
await page.waitForTimeout(2000)
let started = 0
const log = []
page.on('request', request => {
  if (started)
    log.push(
      `+${String(Date.now() - started).padStart(4)}ms ${request.resourceType().padEnd(8)} ${request.url().replace(origin, '').slice(0, 100)}`,
    )
})
page.on('requestfinished', request => {
  if (started)
    log.push(
      `+${String(Date.now() - started).padStart(4)}ms   done   ${request.url().replace(origin, '').slice(0, 100)}`,
    )
})
const target = page.locator(selector).filter({ visible: true }).first()
await target.scrollIntoViewIfNeeded()
await page.waitForTimeout(1000)
await page.evaluate(() => {
  for (const h1 of document.querySelectorAll('h1'))
    h1.dataset.perfSource = 'true'
})
const before = page.url()
started = Date.now()
const startedAt = await page.evaluate(() => performance.now())
await target.hover()
await page.waitForTimeout(120)
log.push(`+${String(Date.now() - started).padStart(4)}ms click`)
await target.click()
await page.waitForURL(url => url.href !== before)
log.push(`+${String(Date.now() - started).padStart(4)}ms url changed`)
await page.waitForFunction(
  () =>
    [...document.querySelectorAll('h1')].some(
      h1 => h1.checkVisibility() && h1.dataset.perfSource !== 'true',
    ),
  null,
  { polling: 16 },
)
log.push(`+${String(Date.now() - started).padStart(4)}ms destination heading`)
const tasks = await page.evaluate(
  since => window.__longTasks.filter(([start]) => start >= since),
  startedAt,
)
for (const [start, duration] of tasks)
  log.push(
    `+${String(Math.round(start - startedAt)).padStart(4)}ms long task ${Math.round(duration)}ms`,
  )
log.sort(
  (a, b) => Number.parseInt(a.slice(1), 10) - Number.parseInt(b.slice(1), 10),
)
console.log(log.join('\n'))
await browser.close()
