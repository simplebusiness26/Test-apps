import { test } from 'node:test'
import assert from 'node:assert/strict'
import { probe } from '../src/probe.mjs'
import { ledger } from '../src/ledger.mjs'
test('diagnostic compares failures once without echoing inputs or provider text', async () => {
  const r = await probe({
    run: async (name, p) => {
      assert.equal(p.max_tokens, 48)
      if (name.includes('gemma'))
        throw Error('4006 daily neurons exceeded private')
      return { response: 'private' }
    },
  })
  assert.equal(r.runs.length, 2)
  assert.equal(r.runs[0].code, '4006')
  assert.equal(r.runs[0].kind, 'quota')
  assert(r.runs[1].reply)
  assert(!JSON.stringify(r).includes('private'))
  assert.equal(
    (await probe({ run: async () => ({ response: 'OK' }) })).runs.length,
    1,
  )
})
test('diagnostic is charged to shared headroom only once, never overwrites provider cooldown', () => {
  const day = '2026-12-13',
    now = Date.parse(day + 'T05:00:00Z'),
    b = { op: 'probe', slot: 1, day, seed: [100, 200] }
  assert(!ledger(null, { ...b, external: 9700 }, now).allowed)
  const first = ledger(null, b, now)
  assert(first.allowed)
  assert.equal(first.s.total, 320)
  assert(!ledger(first.s, b, now).allowed)
  assert(!ledger(null, b, Date.parse(day + 'T23:59:00Z')).allowed)
  const prior = ledger(
    null,
    { ...b, op: 'reserve', call: 1, hold: 10, prior: 100 },
    now,
  )
  assert(!ledger(prior.s, b, now).allowed)
  const s = ledger(
    prior.s,
    { ...b, op: 'settle', call: 1, cost: 10, quota: true },
    now,
  ).s
  assert.equal(ledger(s, b, now).s.providerUntil, now + 3600000)
})
