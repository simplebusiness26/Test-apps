import { test } from 'node:test'
import assert from 'node:assert/strict'
import { draft, review, mandate } from '../src/business.mjs'
import { ledger } from '../src/ledger.mjs'
import { birth, enact, publicView } from '../src/state.mjs'
import { perform, key } from '../src/brain.mjs'
test('model-generated drafts need two real sources and joint approval, private through ordinary actions', async () => {
  const w = birth(100, 5000)
  Object.assign(w, {
    name: 'Test',
    identity: 'Independent',
    goal: 'Study',
    seq: 5,
  })
  const db = new Map()
  for (const i of [1, 2])
    db.set(key(i), {
      life: w.id,
      decision: {
        articles: [
          {
            title: 'Source ' + i,
            url: 'https://example.org/' + i,
            excerpt: 'recorded material',
          },
        ],
      },
    })
  const p = { slot: 1, product: 'private draft', sources: [1, 97] }
  const d = await perform(
    { action: 'plan', memory: 'Notes', proposal: p },
    w,
    db,
  )
  enact(w, d, 200)
  w.seq++
  assert.equal(w.ventures[0].sources.length, 1)
  assert(!JSON.stringify(publicView(w, 201)).includes('private draft'))
  const b = {
    life: w.id,
    slot: 1,
    approve: true,
    revision: 6,
    note: 'Verified all required resources',
  }
  assert.throws(() => review(w, b))
  for (const field of d.proposal.missing) p[field] = 'Test information'
  p.sources = [1, 2]
  w.ventures = await Promise.all(
    [1, 2, 3].map((slot) =>
      draft({ ...p, slot, product: 'Product ' + slot }, w, db, key),
    ),
  )
  b.revision = 7
  assert.throws(() => review(w, b))
  review(w, { ...b, ready: true, evidenceReviewed: true })
  assert.match(mandate(w), /execute and validate/)
  assert.equal(await draft(p, w, db, key), undefined)
})
test('one verified quota recheck preserves spend and cannot be repeated after another quota error', () => {
  const now = Date.now(),
    day = new Date(now).toISOString().slice(0, 10)
  const b = {
    day,
    op: 'recheck',
    revision: 'abc',
    slot: 1,
    external: 44,
    seed: [100, 200],
  }
  const { s } = ledger(
    { day, used: [111, 220], pending: {}, external: 10000 },
    b,
    now,
  )
  assert.equal(s.total, 375)
  s.external = 10000
  assert.equal(ledger(s, b, now).allowed, false)
})
test('quota backoff blocks both slots, keeps actual spend and reopens under existing limits', () => {
  const now = Date.UTC(2026, 11, 13, 1)
  const ticket = {
    slot: 1,
    day: '2026-12-13',
    op: 'reserve',
    prior: 0,
    hold: 180,
    call: 1,
  }
  const { s } = ledger(null, ticket, now)
  ledger(s, { ...ticket, op: 'settle', cost: 180, quota: true }, now)
  assert.equal(s.total, 180)
  assert.equal(ledger(s, { ...ticket, slot: 2 }, now + 1800000).allowed, false)
  assert.equal(ledger(s, { ...ticket, slot: 2 }, now + 3600001).allowed, true)
})
