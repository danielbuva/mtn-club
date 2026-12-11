import assert from 'node:assert/strict'
import test from 'node:test'
import {
  pendingTripTitle,
  rememberPendingTrip,
} from '../lib/trips/pending-trip.ts'

test('a skeleton shows only the title of the trip just opened', t => {
  t.mock.timers.enable({ apis: ['Date'], now: 1_000 })
  assert.equal(pendingTripTitle('a'), null)
  rememberPendingTrip('a', 'Red Rock')
  assert.equal(pendingTripTitle('a'), 'Red Rock')
  assert.equal(pendingTripTitle('b'), null)
  t.mock.timers.tick(10_001)
  assert.equal(pendingTripTitle('a'), null)
})
