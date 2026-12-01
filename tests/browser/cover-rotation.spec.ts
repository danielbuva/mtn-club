import { expect, test } from '@playwright/test'

test('loads one cover, keeps it visible while paging, and reuses it on return', async ({
  page,
}) => {
  const requestedImages = new Set<string>()
  page.on('request', request => {
    const url = new URL(request.url())
    if (url.pathname === '/_next/image') {
      requestedImages.add(url.searchParams.get('url') ?? request.url())
    }
  })
  await page.goto('/')
  const pictures = page.locator('.home-cover img[data-nimg="fill"]')
  const visible = page.locator('.home-cover [aria-hidden="false"] > img')
  await expect(pictures).toHaveCount(1)
  await expect(visible).toHaveJSProperty('complete', true)
  const firstSource = await visible.getAttribute('src')
  expect(firstSource).toBeTruthy()
  expect(requestedImages.size).toBe(1)

  const download = Promise.withResolvers<void>()
  await page.route('**/_next/image?*', async route => {
    await download.promise
    await route.continue()
  })
  const nextImage = page.waitForRequest(
    request => new URL(request.url()).pathname === '/_next/image',
  )
  const previous = page.getByRole('button', { name: 'Previous cover' })
  await previous.focus()
  await page.keyboard.press('Enter')
  await nextImage
  try {
    expect(await visible.getAttribute('src')).toBe(firstSource)
  } finally {
    download.resolve()
  }
  await expect.poll(() => visible.getAttribute('src')).not.toBe(firstSource)
  await expect(visible).toHaveJSProperty('complete', true)
  expect(requestedImages.size).toBe(2)

  await page.getByRole('button', { name: 'Next cover' }).click()
  await expect.poll(() => visible.getAttribute('src')).toBe(firstSource)
  expect(requestedImages.size).toBe(2)
})
