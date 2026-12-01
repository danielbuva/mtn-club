import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import test from 'node:test'
import { promisify } from 'node:util'

const execute = promisify(execFile)
const command = ['scripts/test-stripe-sandbox.mjs']
const cwd = new URL('../', import.meta.url)

test('Stripe sandbox ignores application credentials and refuses live keys before reading a price', async () => {
  await assert.rejects(
    execute(process.execPath, command, {
      cwd,
      env: { STRIPE_SECRET_KEY: 'fixture' },
    }),
    /Missing required sandbox setting: STRIPE_SANDBOX_SECRET_KEY/,
  )
  for (const prefix of ['sk_live_', 'rk_live_', 'pk_test_']) {
    await assert.rejects(
      execute(process.execPath, command, {
        cwd,
        env: { STRIPE_SANDBOX_SECRET_KEY: prefix + 'fixture' },
      }),
      /requires a Stripe test-mode server key/,
    )
  }
  for (const prefix of ['sk_test_', 'rk_test_']) {
    await assert.rejects(
      execute(process.execPath, command, {
        cwd,
        env: { STRIPE_SANDBOX_SECRET_KEY: prefix + 'fixture' },
      }),
      /Missing required sandbox setting: STRIPE_SANDBOX_MEMBERSHIP_PRICE_ID/,
    )
  }
})
