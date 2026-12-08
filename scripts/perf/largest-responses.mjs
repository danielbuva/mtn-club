// Lists the largest responses a mobile visitor downloads for one page.
//
//   node scripts/perf/largest-responses.mjs http://127.0.0.1:3150/gallery
import { chromium } from '@playwright/test'

const url = process.argv[2]
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+\//.test(url))
  throw new Error('Only local pages are measured.')
const browser = await chromium.launch()
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 3,
  isMobile: true,
})
const page = await context.newPage()
const rows = []
page.on('response', async response => {
  const body = await response.body().catch(() => null)
  if (body)
    rows.push({
      kb: Math.round(body.length / 1024),
      type: response.request().resourceType(),
      status: response.status(),
      url: response
        .url()
        .replace(/^https?:\/\/[^/]+/, '')
        .slice(0, 110),
    })
})
await page.goto(url, { waitUntil: 'networkidle' })
await page.waitForTimeout(1000)
await browser.close()
rows.sort((a, b) => b.kb - a.kb)
const total = rows.reduce((sum, row) => sum + row.kb, 0)
console.log(`${rows.length} responses, ${total}KB`)
for (const row of rows.slice(0, 15))
  console.log(
    `${String(row.kb).padStart(6)}KB ${row.type.padEnd(10)} ${row.status} ${row.url}`,
  )
