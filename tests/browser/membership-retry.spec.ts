import { expect, test } from '@playwright/test'
import { mockAuthServices } from './auth-fixtures'

test('a rejected membership application keeps the answers available for correction', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await mockAuthServices(page)
  await page.goto('/membership-sign-up')
  await expect(page.getByText('Security check complete')).toBeVisible()
  const email = page.getByRole('textbox', { name: 'Email address' })
  const name = page.getByRole('textbox', { name: 'Name', exact: true })
  const adult = page.getByRole('radio', { name: /I am 18 or older/ })
  const dues = page.getByRole('radio', { name: 'I have not paid yet' })
  const notes = page.getByRole('textbox', { name: /improve your club/ })
  const submit = page.getByRole('button', { name: 'Create account and submit' })

  await email.fill('applicant@example.test')
  await page
    .getByLabel('Password', { exact: true })
    .fill('synthetic test phrase')
  await page
    .getByLabel('Confirm password', { exact: true })
    .fill('synthetic test phrase')
  await name.fill('Synthetic Applicant')
  await adult.check()
  await dues.check()
  await notes.fill('Interested in the weekly meetup.')
  await submit.click()

  const error = page.getByRole('main').getByRole('alert')
  await expect(error).toContainText('Choose at least one outdoor activity.')
  await expect(error).toBeFocused()
  await expect(email).toHaveValue('applicant@example.test')
  await expect(name).toHaveValue('Synthetic Applicant')
  await expect(adult).toBeChecked()
  await expect(dues).toBeChecked()
  await expect(notes).toHaveValue('Interested in the weekly meetup.')

  await submit.click()
  await expect(error).toBeFocused()
})
