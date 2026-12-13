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
import { prompt } from '../src/brain.mjs'
test('paired commercial boot, distinct names, no unscoped activity or invented evidence', async () => {
  const w = {
    ...birth(10, 5000),
    workstation: true,
    peer: { name: 'Other', born: 1 },
    slot: 1,
    scars: [{ name: 'Prior' }],
  }
  const raw = {
    action: 'plan',
    name: 'Fresh',
    identity: 'Founder',
    goal: 'Sell to shops',
    memory: 'Review',
    proposal: { product: 'Invoices', customers: 'Shops', pricing: '£5' },
  }
  const boot = prompt(w, 10).messages[0].content
  assert(boot.includes('revenue') && !boot.includes('Sunflower'))
  for (const name of ['Other', 'Othér', 'PRIOR'])
    await assert.rejects(perform({ ...raw, name }, w, new Map()), /name/)
  await assert.rejects(perform({ ...raw, action: 'walk' }, w, new Map()))
  for (const product of ['Invoices', 'Templates', 'Budgets']) {
    const d = await perform(
      { ...raw, proposal: { ...raw.proposal, product } },
      w,
      new Map(),
    )
    enact(w, d, 20)
    w.seq++
    assert.equal(w.site, 'home')
    assert(d.proposal.missing.includes('sources'))
  }
  assert.equal(w.ventures.length, 3)
  assert(prompt(w, 20).messages[0].content.includes('Complete proposal'))
  await assert.rejects(
    perform({ action: 'search', topic: 'garden' }, w, new Map()),
    /buyer_purpose/,
  )
  await assert.rejects(
    perform({ action: 'observe' }, w, new Map()),
    /commercial_scope/,
  )
  assert.equal(publicView(w, 30).readyCount, 0)
})
test('normalises model-supplied buyer and price structures without adding a price', async () => {
  const w = { ...birth(0, 5000), workstation: true }
  const raw = {
    name: 'Example',
    identity: 'Founder',
    goal: 'Make sales',
    memory: 'check fit',
    action: 'plan',
    proposal: {
      offer: 'Letters',
      targetCustomers: ['Dentists'],
      pricing: { GBP: 8, unit: 'monthly' },
    },
  }
  const d = await perform(raw, w, new Map())
  assert.equal(d.proposal.pricing, 'GBP 8, unit monthly')
  assert.equal(d.proposal.customers, 'Dentists')
  delete raw.proposal.pricing
  await assert.rejects(perform(raw, w, new Map()), /business_offer/)
})
import { displayFounder } from '../public/founder.mjs'
test('a duplicated name is labelled temporarily without overwriting history', () => {
  const old = { name: 'Kaelen', born: 1 },
    next = { name: 'Kaelen', born: 2 }
  assert.equal(displayFounder(old, next), 'Kaelen')
  assert.equal(displayFounder(next, old), 'New founder')
  assert.equal(next.name, 'Kaelen')
  next.name = 'Rowan'
  assert.equal(displayFounder(next, old), 'Rowan')
})
