import assert from 'node:assert/strict'
import test from 'node:test'
import { captureGuardianTestEmail } from '../lib/guardian/test-mail.ts'

const recipient = 'guardian@example.test'
const message = {
  subject: 'Synthetic code',
  text: 'Test only',
  html: '<p>Test only</p>',
}
const local = {
  NODE_ENV: 'development',
  NEXT_PUBLIC_SITE_URL: 'http://localhost:3000',
  NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:55621',
  GUARDIAN_TEST_MAILPIT_PORT: '55624',
}

test('guardian test mail goes to the local inbox without following redirects', async () => {
  const sent = await captureGuardianTestEmail(
    recipient,
    message,
    local,
    async (url, init) => {
      assert.equal(url, 'http://127.0.0.1:55624/api/v1/send')
      assert.equal(init.redirect, 'error')
      assert.deepEqual(JSON.parse(init.body).To, [{ Email: recipient }])
      return new Response(null, { status: 200 })
    },
  )
  assert.equal(sent, true)
})

test('test mail requires local app and database, explicit port and synthetic recipient', async () => {
  let attempts = 0
  const send = () => {
    attempts++
    return Promise.resolve(new Response())
  }
  for (const overrides of [
    { NODE_ENV: 'production' },
    { GUARDIAN_TEST_MAILPIT_PORT: undefined },
    { GUARDIAN_TEST_MAILPIT_PORT: '80@example.com' },
    { GUARDIAN_TEST_MAILPIT_PORT: '65536' },
    { NEXT_PUBLIC_SUPABASE_URL: 'https://example.supabase.co' },
    { NEXT_PUBLIC_SITE_URL: 'https://example.com' },
  ]) {
    assert.equal(
      await captureGuardianTestEmail(
        recipient,
        message,
        { ...local, ...overrides },
        send,
      ),
      false,
    )
  }
  assert.equal(
    await captureGuardianTestEmail(
      'guardian@example.com',
      message,
      local,
      send,
    ),
    false,
  )
  assert.equal(attempts, 0)
})

test('a failed capture is reported as unsent', async () => {
  for (const failure of [
    () => Promise.resolve(new Response(null, { status: 500 })),
    () => Promise.reject(new Error('inbox unavailable')),
  ]) {
    assert.equal(
      await captureGuardianTestEmail(recipient, message, local, failure),
      false,
    )
  }
})
