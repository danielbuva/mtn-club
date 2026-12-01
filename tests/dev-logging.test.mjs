import assert from 'node:assert/strict'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants.js'
import nextConfigLoader from 'next/dist/server/config.js'

test('development request logs omit sensitive URLs and Server Function arguments', async () => {
  const config = await nextConfigLoader.default(
    PHASE_DEVELOPMENT_SERVER,
    fileURLToPath(new URL('../', import.meta.url)),
    { silent: true },
  )
  const { serverFunctions, incomingRequests } = config.logging
  assert.equal(serverFunctions, false)
  const ignored = url =>
    incomingRequests.ignore.some(pattern => pattern.test(url))

  for (const url of [
    '/guardian/sample',
    '/guardian/sample/copy',
    '/auth/confirm',
    '/welcome?code=sample',
    '/join?returnTo=sample',
    '/welcome?custom=sample',
    '/admin/accounts/sample',
    '/profile/events/guardian',
    '/api/waivers/sample/document',
    '/trips/sample/registrations/export',
  ])
    assert.ok(ignored(url), url)
  for (const url of ['/', '/welcome', '/schedule', '/trips'])
    assert.ok(!ignored(url), url)
})
