import { expect, test } from '@playwright/test'

test('discovery pages identify themselves even when reached through a campaign link', async ({
  page,
  baseURL,
}) => {
  for (const path of ['/', '/welcome', '/join', '/schedule', '/membership']) {
    await page.goto(`${path}?source=fair`)
    await expect(page.locator('link[rel="canonical"]')).toHaveJSProperty(
      'href',
      new URL(path, baseURL).href,
    )
  }
})

test('the sitemap lists fixed public entry points and previews discourage crawling', async ({
  request,
}) => {
  const sitemap = await request.get('/sitemap.xml')
  expect(sitemap.ok()).toBe(true)
  expect(sitemap.headers()['content-type']).toContain('xml')
  const urls = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(
    ([, url]) => url,
  )
  const origin = 'https://unlvmountainclub.com'
  expect(urls).toContain(`${origin}/schedule`)
  expect(urls).toContain(`${origin}/join`)
  for (const url of urls) {
    expect(url).toMatch(/^https:\/\/unlvmountainclub\.com\/(?:[a-z-]+)?$/)
    expect(new URL(url).pathname).not.toMatch(
      /^\/(?:auth|profile|admin|guardian|api|form-lab|membership-sign-up)/,
    )
  }
  const robots = await request.get('/robots.txt')
  expect(robots.ok()).toBe(true)
  expect(await robots.text()).toMatch(/^Disallow: \/$/m)
  expect(sitemap.headers()['x-robots-tag']).toContain('noindex')
})
