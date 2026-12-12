import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { seal, unseal } from '../tools/archive.mjs'
import { checkPredecessor } from '../tools/handover.mjs'
test('encrypted archive rejects damage, renumbering and wrong keys', () => {
  const a = {
    state: { id: 'test', born: 123, schema: 2, seq: 1, count: 0 },
    events: [{ type: 'birth', at: 123, id: 1, life: 'test' }],
  }
  const key = randomBytes(32),
    b = seal(a, key)
  assert.deepEqual(unseal(b, key), a)
  assert.throws(() => unseal(b, randomBytes(32)))
  b[46] ^= 1
  assert.throws(() => unseal(b, key))
  a.events[0].id = 4
  assert.throws(() => seal(a, key))
})
test('public, busy and stale predecessor exports fail offline review', () => {
  const world = {
    born: 123,
    name: 'Test',
    memory: 'Fixture',
    inferenceAudit: [],
    journal: [],
    budget: {},
    totalCalls: 2,
    successfulDecisions: 1,
  }
  const a = { world, alarm: 456, 'account-quota': null }
  assert.equal(checkPredecessor(a, structuredClone(a), world).length, 64)
  assert.throws(() => checkPredecessor(a, a, { ...world, totalCalls: 3 }))
  world.lease = { until: 500 }
  assert.throws(() => checkPredecessor(a, a, world))
  delete world.lease
  delete world.memory
  assert.throws(() => checkPredecessor(a, a, world))
})
