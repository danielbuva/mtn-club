import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { z } from 'zod'
import {
  cleanup,
  createAccount,
  messageFor,
} from '../../integration/auth-services.mjs'
import {
  prepareGuardianWaiver,
  removeGuardianWaiver,
} from '../guardian-browser-fixture'
import { signIn } from './fixtures'

// Signing links and codes are credentials, even for synthetic accounts.
test.use({ trace: 'off', screenshot: 'off', video: 'off' })
test('same-device guardian verifies a local inbox and signs an annual waiver for officer review', async ({
  page,
  context,
}) => {
  test.skip(
    process.env.REGISTRATION_PRODUCTION_TEST === 'true',
    'The local guardian inbox transport runs only in development builds.',
  )
  const participant = await createAccount()
  const officer = await createAccount()
  const email = `guardian-${randomUUID()}@example.test`
  try {
    if (!participant.email) throw new Error('Fixture account requires an email')
    prepareGuardianWaiver(participant.id, officer.id)
    await signIn(context, { email: participant.email })
    await page.goto('/profile/events/guardian')
    await page.getByRole('button', { name: /They’re with me/ }).click()
    await page
      .getByRole('button', { name: 'I’m the parent or guardian' })
      .click()
    await page.getByLabel('Your full legal name').fill('Fixture Guardian')
    await page.getByLabel('Your email', { exact: true }).fill(email)
    await page.getByLabel('Your phone').fill('7025550101')
    await page.getByLabel(/Your relationship to/).fill('Parent')
    await page.getByRole('button', { name: 'Email me a code' }).click()
    const code = page.getByLabel('6-digit code')
    await expect(code).toBeVisible()
    const message = await messageFor(
      email,
      /^\d{6} is your Mountain Club signing code$/,
    )
    const match = z
      .string()
      .parse(message.Text)
      .match(/Your signing code: (\d{6})/)
    if (!match) throw new Error('Local signing email is missing its code')
    await code.fill(match[1] === '000000' ? '000001' : '000000')
    await page.getByRole('button', { name: 'Confirm code' }).click()
    await expect(
      page.getByText('That code doesn’t match. 4 tries left.'),
    ).toBeVisible()
    await code.fill(match[1])
    await page.getByRole('button', { name: 'Confirm code' }).click()
    await expect(
      page.getByRole('heading', { name: 'Read and sign.' }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Read the full waiver' }).click()
    const dialog = page.getByRole('dialog')
    await dialog
      .getByRole('region', { name: 'Full waiver document' })
      .evaluate(element => {
        element.scrollTop = element.scrollHeight
      })
    await dialog.getByRole('button', { name: 'Return to form' }).click()
    const initials = page.getByRole('textbox', { name: /^Initials for/ })
    await expect(initials).toHaveCount(7)
    for (const field of await initials.all()) await field.fill('FG')
    await page.getByRole('checkbox', { name: /I’ve read the waiver/ }).check()
    await page
      .getByLabel('Date of birth')
      .fill(`${new Date().getUTCFullYear() - 16}-01-01`)
    await page.getByLabel('Local address').fill('100 Synthetic Lane')
    await page.getByLabel('Name', { exact: true }).fill('Fixture Contact')
    await page.getByLabel('Relationship', { exact: true }).fill('Parent')
    await page.getByLabel('Phone', { exact: true }).fill('7025550102')
    await page.getByLabel('Address', { exact: true }).fill('101 Synthetic Lane')
    await page
      .getByRole('checkbox', { name: /legally allowed to sign/ })
      .check()
    await page.getByLabel('Type your full legal name').fill('Fixture Guardian')
    await page.getByRole('button', { name: 'Sign for Fixture' }).click()
    await expect(
      page.getByRole('heading', { name: /It’s signed/ }),
    ).toBeVisible()
    await page
      .getByRole('link', { name: 'Back to guardian permission' })
      .click()
    await expect(
      page.getByRole('heading', { name: 'Your guardian signed.' }),
    ).toBeVisible()
  } finally {
    removeGuardianWaiver(participant.id, officer.id)
    await cleanup()
  }
})
