// Browser journey measurements on an emulated mid-range phone.
//
//   node scripts/perf/measure-client.mjs http://127.0.0.1:3150 [runs=3] [out.json]
//
// Cold page loads record LCP, CLS, long-task blocking time, and transferred
// JavaScript and total bytes. Client navigations record the time from a click
// to the destination's main heading, and whether a loading skeleton showed in
// between. CPU is slowed 4x and the network shaped to a fast 4G connection.
import { readFileSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { createServerClient } from '@supabase/ssr'
import {
  captchaToken,
  password,
  status,
} from '../../tests/integration/auth-services.mjs'

const origin = process.argv[2] ?? 'http://127.0.0.1:3150'
const runs = Number(process.argv[3] ?? 3)
const out = process.argv[4]
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin))
  throw new Error('Measurements only run against a local server.')
const fixture = JSON.parse(
  readFileSync('test-results/perf-fixture.json', 'utf8'),
)

async function sessionCookies(email) {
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
  return [...jar].map(([name, value]) => ({
    name,
    value,
    url: origin,
    sameSite: 'Lax',
  }))
}

async function throttle(page) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await cdp.send('Network.enable')
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 40,
    downloadThroughput: (9 * 1024 * 1024) / 8,
    uploadThroughput: (1.5 * 1024 * 1024) / 8,
  })
}

const vitalsScript = () => {
  window.__vitals = { lcp: 0, cls: 0, tbt: 0 }
  new PerformanceObserver(list => {
    for (const entry of list.getEntries()) window.__vitals.lcp = entry.startTime
  }).observe({ type: 'largest-contentful-paint', buffered: true })
  new PerformanceObserver(list => {
    for (const entry of list.getEntries())
      if (!entry.hadRecentInput) window.__vitals.cls += entry.value
  }).observe({ type: 'layout-shift', buffered: true })
  new PerformanceObserver(list => {
    for (const entry of list.getEntries())
      window.__vitals.tbt += Math.max(0, entry.duration - 50)
  }).observe({ type: 'longtask', buffered: true })
}

async function newPage(browser, cookies) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
  })
  if (cookies) await context.addCookies(cookies)
  const page = await context.newPage()
  await page.addInitScript(vitalsScript)
  await throttle(page)
  return { context, page }
}

async function coldLoad(browser, cookies, path) {
  const { context, page } = await newPage(browser, cookies)
  let js = 0
  let total = 0
  page.on('response', async response => {
    const length = Number(
      (await response.headerValue('content-length').catch(() => null)) ?? 0,
    )
    const size =
      length ||
      (await response
        .body()
        .then(body => body.length)
        .catch(() => 0))
    total += size
    if (response.request().resourceType() === 'script') js += size
  })
  await page.goto(origin + path, { waitUntil: 'networkidle' })
  await page.waitForTimeout(500)
  const vitals = await page.evaluate(() => window.__vitals)
  await context.close()
  return { ...vitals, jsKB: js / 1024, totalKB: total / 1024 }
}

async function navigation(browser, cookies, from, link, heading) {
  const { context, page } = await newPage(browser, cookies)
  await page.goto(origin + from, { waitUntil: 'networkidle' })
  // Let viewport prefetches finish the way a reader would before clicking.
  await page.waitForTimeout(1500)
  const target = page.locator(link).filter({ visible: true }).first()
  await target.scrollIntoViewIfNeeded()
  await page.waitForTimeout(800)
  const skeleton = page.locator('[aria-busy="true"]')
  let sawSkeleton = false
  let started = Date.now()
  const poll = setInterval(async () => {
    if (await skeleton.count().catch(() => 0)) sawSkeleton = true
  }, 16)
  // Mark the source page's headings so they cannot satisfy the wait.
  await page.evaluate(() => {
    for (const h1 of document.querySelectorAll('h1'))
      h1.dataset.perfSource = 'true'
  })
  const before = page.url()
  // Readers point or touch shortly before the click lands.
  await target.hover()
  await page.waitForTimeout(120)
  started = Date.now()
  await target.click()
  await page.waitForURL(url => url.href !== before, { timeout: 20000 })
  // The destination's own main heading, not the one still on screen.
  await page.waitForFunction(
    ([pattern]) =>
      [...document.querySelectorAll('h1')].some(
        h1 =>
          h1.checkVisibility() &&
          new RegExp(pattern, 'i').test(h1.textContent ?? '') &&
          !h1.closest('[aria-hidden="true"]') &&
          h1.dataset.perfSource !== 'true',
      ),
    [heading.source],
    { timeout: 20000, polling: 16 },
  )
  const ms = Date.now() - started
  // The skeleton can already show the trip's title, so time the full page too.
  await page.waitForFunction(
    () => !document.querySelector('main[aria-busy="true"]'),
    null,
    { timeout: 20000, polling: 16 },
  )
  const fullMs = Date.now() - started
  clearInterval(poll)
  await context.close()
  return { ms, fullMs, sawSkeleton }
}

const median = values => {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)]
}

const trip = fixture.upcomingTripId
const loads = {
  anonymous: ['/', '/schedule', '/trips', `/trips/${trip}`, '/gallery'],
  member: ['/', '/trips', `/trips/${trip}`, '/profile/trips', '/membership'],
}
const navigations = {
  anonymous: [
    ['/schedule', `a[href^="/trips/"]`, /.+/, 'schedule -> trip'],
    ['/trips', '[aria-label^="Open details for"]', /.+/, 'trips -> trip'],
  ],
  member: [
    ['/trips', '[aria-label^="Open details for"]', /.+/, 'trips -> trip'],
    ['/profile/trips', `a[href^="/trips/"]`, /.+/, 'my trips -> trip'],
  ],
}

const browser = await chromium.launch()
const results = { loads: [], navigations: [] }
for (const persona of ['anonymous', 'member']) {
  const cookies =
    persona === 'member' ? await sessionCookies(fixture.member) : null
  for (const path of process.env.NAV_ONLY ? [] : loads[persona]) {
    await coldLoad(browser, cookies, path) // warm server caches
    const samples = []
    for (let i = 0; i < runs; i++)
      samples.push(await coldLoad(browser, cookies, path))
    const row = {
      persona,
      path: path.replace(trip, ':trip'),
      lcpMs: Math.round(median(samples.map(s => s.lcp))),
      cls: Number(median(samples.map(s => s.cls)).toFixed(3)),
      tbtMs: Math.round(median(samples.map(s => s.tbt))),
      jsKB: Math.round(median(samples.map(s => s.jsKB))),
      totalKB: Math.round(median(samples.map(s => s.totalKB))),
    }
    results.loads.push(row)
    console.log(
      `load ${persona.padEnd(9)} ${row.path.padEnd(16)} LCP ${String(row.lcpMs).padStart(5)}ms  CLS ${row.cls}  TBT ${String(row.tbtMs).padStart(4)}ms  JS ${row.jsKB}KB  total ${row.totalKB}KB`,
    )
  }
  for (const [from, link, heading, label] of navigations[persona]) {
    const samples = []
    for (let i = 0; i < runs; i++)
      samples.push(await navigation(browser, cookies, from, link, heading))
    const row = {
      persona,
      label,
      clickToContentMs: median(samples.map(s => s.ms)),
      clickToFullMs: median(samples.map(s => s.fullMs)),
      skeletonShown: samples.filter(s => s.sawSkeleton).length,
      runs,
    }
    results.navigations.push(row)
    console.log(
      `nav  ${persona.padEnd(9)} ${label.padEnd(16)} click->title ${String(row.clickToContentMs).padStart(5)}ms  full ${String(row.clickToFullMs).padStart(5)}ms  skeleton ${row.skeletonShown}/${runs}`,
    )
  }
}
await browser.close()
if (out) writeFileSync(out, JSON.stringify(results, null, 2))
