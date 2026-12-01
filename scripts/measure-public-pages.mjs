import { spawnSync } from 'node:child_process'

if (!process.argv[2]) {
  console.error('Usage: node scripts/measure-public-pages.mjs <site-origin>')
  process.exit(1)
}
const origin = new URL(process.argv[2]).origin
const routes = ['/', '/join', '/auth/login']
const profiles = ['mobile', 'desktop']
const samples = new Map()

// Keep the browser report (including HTML, screenshots and resource URLs) in memory.
function measure(path, profile) {
  const url = new URL(path, origin).href
  const args = [
    url,
    '--chrome-flags=--headless=new --disable-gpu',
    '--quiet',
    '--no-enable-error-reporting',
    '--only-categories=performance,accessibility,seo',
    '--blocked-url-patterns=*/_vercel/insights/*',
    '--output=json',
    '--output-path=stdout',
  ]
  if (profile === 'desktop') args.push('--preset=desktop')
  const result = spawnSync('lighthouse', args, {
    encoding: 'utf8',
    maxBuffer: 50 * 1024 * 1024,
    timeout: 120_000,
  })
  if (result.error) throw result.error
  if (result.status !== 0) {
    throw new Error(
      `Lighthouse failed on ${path} (${profile}). Check Chrome and the server.`,
    )
  }
  const report = JSON.parse(result.stdout)
  if (
    report.runtimeError ||
    report.finalDisplayedUrl !== url ||
    report.audits['http-status-code'].score !== 1
  ) {
    throw new Error(
      `Could not measure the requested page at ${path} (${profile}).`,
    )
  }
  const { audits, categories } = report
  const resources = audits['resource-summary'].details.items
  const kib = type =>
    resources.find(item => item.resourceType === type).transferSize / 1024
  const failures = categories.accessibility.auditRefs
    .filter(ref => ref.weight > 0 && audits[ref.id].score === 0)
    .map(ref => ref.id)
  return {
    measuredAt: report.fetchTime,
    lighthouse: report.lighthouseVersion,
    browser: report.environment.hostUserAgent.match(/Chrome\/[\d.]+/)?.[0],
    failures,
    metrics: {
      performance: categories.performance.score * 100,
      accessibility: categories.accessibility.score * 100,
      seo: categories.seo.score * 100,
      lcpSeconds: audits['largest-contentful-paint'].numericValue / 1000,
      cls: audits['cumulative-layout-shift'].numericValue,
      tbtMs: audits['total-blocking-time'].numericValue,
      totalKiB: kib('total'),
      scriptKiB: kib('script'),
      imageKiB: kib('image'),
    },
  }
}

for (let round = 1; round <= 3; round++) {
  for (const path of routes) {
    for (const profile of profiles) {
      const sample = measure(path, profile)
      const key = `${profile} ${path}`
      const group = samples.get(key) ?? []
      group.push(sample.metrics)
      samples.set(key, group)
      console.log(JSON.stringify({ round, path, profile, ...sample }))
    }
  }
}

for (const [target, group] of samples) {
  const medians = Object.fromEntries(
    Object.keys(group[0]).map(name => {
      const values = group.map(sample => sample[name]).sort((a, b) => a - b)
      return [name, values[1]]
    }),
  )
  console.log(JSON.stringify({ target, medians }))
}
