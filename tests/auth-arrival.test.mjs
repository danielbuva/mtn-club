import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { ARRIVAL_MARKER, hasPendingArrival } from '../lib/auth/notices.ts'

test('only a pending sign-in result asks the server for a notice', () => {
  assert.equal(hasPendingArrival(''), false)
  assert.equal(hasPendingArrival('theme=dark; mc-auth-link=x'), false)
  assert.equal(hasPendingArrival(`theme=dark; ${ARRIVAL_MARKER}=1`), true)

  const component = readFileSync('components/auth/auth-notices.tsx', 'utf8')
  const guard = component.indexOf('!hasPendingArrival(document.cookie)')
  assert.ok(
    guard > 0 && guard < component.indexOf('consumeAuthArrival(notice)'),
  )
})

test('the arrival marker is set and cleared with the sealed cookie', () => {
  const source = readFileSync('lib/auth/flow-cookies.ts', 'utf8')
  assert.match(source, /\.set\(ARRIVAL_MARKER, '1'/)
  assert.match(source, /\.delete\(ARRIVAL_MARKER\)/)
})
