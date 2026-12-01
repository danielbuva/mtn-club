import { expect, type Page, test } from '@playwright/test'
import type { User } from '@supabase/supabase-js'
import {
  admin,
  cleanup,
  confirmationLink,
  createAccount,
  messageFor,
  password,
  remember,
  successful,
  testEmail,
} from '../auth-services.mjs'

test.afterAll(cleanup)

async function confirmDuesAsTreasurer(officer: Page, applicantEmail: string) {
  const treasurer = await createAccount()
  if (!treasurer.email) throw new Error('Expected a local treasurer email')
  const role = await admin
    .from('admin_roles')
    .select('id')
    .eq('key', 'treasurer')
    .eq('is_super_admin', false)
    .single()
  if (role.error) throw new Error('Local treasurer role is missing')
  const assignment = await admin
    .from('admin_user_roles')
    .insert({ role_id: role.data.id, user_id: treasurer.id })
  expect(assignment.error).toBeNull()
  const profile = await admin.from('profiles').upsert({
    user_id: treasurer.id,
    display_name: 'Test Treasurer',
    first_name: 'Test',
    last_name: 'Treasurer',
  })
  expect(profile.error).toBeNull()

  await officer.goto('/auth/login?returnTo=%2Fadmin%2Fmembership')
  await expect(officer.locator('input[name="captchaToken"]')).not.toHaveValue(
    '',
    {
      timeout: 30000,
    },
  )
  await officer
    .getByLabel('Email address', { exact: true })
    .fill(treasurer.email)
  await officer.getByLabel('Password', { exact: true }).fill(password)
  await officer.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(officer).toHaveURL(/\/admin\/membership$/)
  const application = officer
    .locator('details')
    .filter({ hasText: applicantEmail })
  await application.locator('summary').click()
  await application.getByLabel('Payment status').selectOption('accepted')
  await application.getByRole('button', { name: 'Update status' }).click()
  await expect(application).toHaveCount(0)
}

test('verified signup reaches membership and a treasurer can confirm dues', async ({
  page,
  browser,
}) => {
  const email = testEmail()
  await page.goto('/membership-sign-up')
  await expect(page).toHaveURL(/\/membership-sign-up$/)
  await page.getByLabel('Email address', { exact: true }).fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByLabel('Confirm password', { exact: true }).fill(password)
  await page.getByLabel('Name', { exact: true }).fill('Isolated auth member')
  await page.getByRole('radio', { name: 'I am 18 or older' }).check()
  await page.getByRole('radio', { name: 'I have not paid yet' }).check()
  await page.getByRole('checkbox', { name: 'Hiking', exact: true }).check()
  // Actual Cloudflare test widget: no mocked browser token or Auth endpoint.
  await expect(page.locator('input[name="captchaToken"]')).not.toHaveValue('', {
    timeout: 30000,
  })
  await page
    .getByRole('button', { name: 'Create account and submit', exact: true })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Check your email.' }),
  ).toBeVisible()
  const users = successful(await admin.auth.admin.listUsers()).users
  const user = remember(
    users.find((candidate: User) => candidate.email === email),
  )
  expect(user.email_confirmed_at).toBeFalsy()
  const link = confirmationLink(
    await messageFor(email, 'Confirm your Mountain Club email'),
    'signup',
  )
  const confirmedContext = await browser.newContext()
  try {
    const confirmed = await confirmedContext.newPage()
    await confirmed.goto(link.toString())
    await confirmed
      .getByRole('button', { name: 'Confirm and continue' })
      .click()
    await expect(confirmed).toHaveURL(/\/membership$/)
    const saved = await admin
      .from('membership_applications')
      .select('user_id,status,full_name')
      .eq('user_id', user.id)
      .single()
    expect(saved.error).toBeNull()
    expect(saved.data?.status).toBe('submitted')
    expect(saved.data?.full_name).toBe('Isolated auth member')
    await confirmed.goto('/membership-sign-up')
    await expect(confirmed).toHaveURL(/\/membership$/)
    expect(
      successful(await admin.auth.admin.getUserById(user.id)).user.id,
    ).toBe(user.id)

    await confirmed.goto('/admin/membership')
    await expect(confirmed).toHaveURL(/\/auth\/admin-access\?reason=forbidden$/)
    // The original browser remained signed out when the applicant confirmed
    // their email in the second browser. Use it for the independent reviewer.
    await confirmDuesAsTreasurer(page, email)
    await confirmed.goto('/membership')
    await expect(
      confirmed.getByRole('heading', { name: 'Membership active' }),
    ).toBeVisible()
  } finally {
    await confirmedContext.close()
    // Confirmed dues deliberately block deleting an account with retained
    // payment evidence. Remove just this new applicant's synthetic fixtures.
    for (const table of [
      'membership_entitlements',
      'membership_zelle_payments',
    ]) {
      const result = await admin.from(table).delete().eq('user_id', user.id)
      expect(result.error).toBeNull()
    }
  }
})
