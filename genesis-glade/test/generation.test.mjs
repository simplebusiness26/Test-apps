import { test } from 'node:test'
import assert from 'node:assert/strict'
import { birth } from '../src/state.mjs'
import {
  assess,
  recordTurn,
  successor,
  readiness,
  privateStore,
  shelf,
} from '../src/generation.mjs'
import { perform, key } from '../src/brain.mjs'
import { verify } from '../tools/archive.mjs'
import { readFileSync } from 'node:fs'
import { Miniflare } from 'miniflare'
import { createHash, randomBytes } from 'node:crypto'
const binary = readFileSync('node_modules/quickjs-wasi/quickjs.wasm')
test('warning windows exclude outages and protect recent work, successor retains assets and slot budget', () => {
  const w = birth(1, 5000)
  w.ventures = [{ approved: true }]
  let now = 2
  const run = (mode) =>
    assess(
      w,
      {
        life: w.id,
        seq: w.seq,
        mode,
        confirmed: true,
        ready: true,
        hours: 24,
        note: 'Review the evidence and milestone',
      },
      now,
    )
  run('start')
  w.issue = 'quota'
  recordTurn(w, { kind: 'walk' }, (now += 86400000))
  assert.equal(w.assessment.active, 0)
  w.issue = null
  for (let i = 0; i < 3; i++) {
    assert.throws(() => run('warn'))
    for (let j = 0; j < 96; j++)
      recordTurn(w, { kind: 'walk' }, (now += 900000))
    run('warn')
  }
  assert(!readiness(w))
  for (let j = 0; j < 96; j++) recordTurn(w, { kind: 'walk' }, (now += 900000))
  assert(readiness(w))
  recordTurn(w, { kind: 'develop' }, now++)
  assert(!readiness(w))
  assert.throws(() => run('release'))
  run('progress')
  assert.equal(w.assessment.level, 0)
})
test('all residents can run an independent copy and private correspondence stays inaccessible', async () => {
  globalThis.GLADE_ENGINE = new WebAssembly.Module(binary)
  const w = {
    ...birth(1, 5000),
    name: 'Test',
    identity: 'New',
    goal: 'Study',
    generation: 1,
    slot: 1,
    seq: 20,
    peer: { id: 'peer' },
  }
  const db = new Map([
    [
      key(4),
      {
        id: 4,
        life: 'peer',
        decision: {
          kind: 'develop',
          title: 'A',
          share: false,
          content: { files: { 'main.js': 'function sum(a,b){return a+b}' } },
        },
      },
    ],
    [
      key(3),
      {
        id: 3,
        life: 'prior',
        decision: { kind: 'letter', content: 'private' },
      },
    ],
  ])
  w.catalogue = (slot, before, ref) => shelf(db, before, ref)
  const action = {
    action: 'develop',
    baseSlot: 2,
    baseRef: 4,
    memory: 'testing',
    share: true,
    content: { 'test.js': 'assert(sum(2,3)===5)' },
  }
  const d = await perform(action, w, db)
  assert.equal(d.content.result.checks, 1)
  assert(!d.share)
  assert(!db.get(key(4)).decision.content.files['test.js'])
  assert.equal(await shelf(db, undefined, 3), null)
  assert.equal(await privateStore(db, w).get(key(3)), undefined)
  w.peer.id = 'replacement'
  await assert.rejects(perform(action, w, db))
  action.reconsider = Object.fromEntries(
    [
      'attempt',
      'evidence',
      'failure',
      'opportunity',
      'change',
      'reason',
      'resources',
      'measure',
    ].map((k) => [k, 'Test reason ' + k]),
  )
  assert((await perform(action, w, db)).reconsider)
})
test('isolated workerd death, successor, original archive and replica', async (t) => {
  const token = randomBytes(32).toString('hex'),
    hash = createHash('sha256').update(token).digest('hex')
  const { build } = await import('esbuild')
  const fixture = `
  if(p==='/owner'){
   const b=await req.clone().json()
   if(b.op==='fixture'){
     const w=await db.get('life')
     w.paused=b.manual===true
     w.issue=b.manual?'quota':null
     if(!b.manual)w.assessment={level:3,turns:8,active:100,period:90}
     w.name='Fixture'
     await db.put('life',w)
     return Response.json(true)
   }
   if(b.op==='advance'){
     const original=Date.now
     try{
       Date.now=()=>original()+65000
       await this.alarm()
     }finally{Date.now=original}
     return Response.json(true)
   }
  }
  `
  const entry = readFileSync('src/worker.mjs', 'utf8').replace(
    "if (p === '/commission')",
    fixture + "if (p === '/commission')",
  )
  const instrumented = (
    await build({
      stdin: { contents: entry, resolveDir: process.cwd() + '/src' },
      bundle: true,
      format: 'esm',
      write: false,
    })
  ).outputFiles[0].text
  const mf = new Miniflare({
    modules: [
      {
        type: 'ESModule',
        path: 'worker.mjs',
        contents:
          "import engine from './quickjs.wasm';globalThis.GLADE_ENGINE=engine;" +
          instrumented,
      },
      { type: 'CompiledWasm', path: 'quickjs.wasm', contents: binary },
    ],
    compatibilityDate: '2025-12-01',
    durableObjects: {
      LIFE: { className: 'Inhabitant', useSQLite: true },
      SAFE: { className: 'Vault', useSQLite: true },
    },
    bindings: {
      SHARE: '5000',
      ENABLED: '0',
      PAIR: '1',
      BOOT_HASH: hash,
      BOOT_UNTIL: String(Date.now() + 30000),
      OWNER_HASH: hash,
    },
  })
  t.after(() => mf.dispose())
  const call = (b, slot = 1, path = 'api/creator') =>
    mf.dispatchFetch('https://local/' + path + '?resident=' + slot, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token },
      body: JSON.stringify(b),
    })
  assert((await call({}, 1, 'internal/commission')).ok)
  assert((await call({ op: 'launchPair' })).ok)
  assert.equal((await call({ op: 'launchPair' })).status, 409)
  const owner = async (b) => {
    const r = await call(b)
    assert.equal(r.status, 200, b.op)
    return r.json()
  }
  const east = async (b) => {
    const r = await call(b, 2)
    assert.equal(r.status, 200, b.op)
    return r.json()
  }
  await east({ op: 'fixture', manual: true })
  const initial = (await east({ op: 'status' })).world
  const payload = {
    op: 'assessment',
    mode: 'manual',
    seq: initial.seq,
    life: initial.id,
    confirmed: true,
    confirmName: initial.name,
  }
  assert.equal((await call(payload, 1)).status, 409)
  assert.equal(
    (await call({ ...payload, confirmName: 'incorrect' }, 2)).status,
    409,
  )
  assert.equal((await call({ ...payload, confirmed: false }, 2)).status, 409)
  assert.equal(
    (
      await mf.dispatchFetch('https://local/api/creator?resident=2', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
    ).status,
    404,
  )
  await east(payload)
  const started = await east({ op: 'status' })
  assert(started.world.hunt.manual && started.alarm)
  assert.equal((await call(payload, 2)).status, 409)
  await east({ ...payload, seq: started.world.seq, mode: 'cancel' })
  const cancelled = await east({ op: 'status' })
  assert(!cancelled.world.hunt && cancelled.world.paused && !cancelled.alarm)
  assert.equal((await call(payload, 2)).status, 409)
  await east({ ...payload, seq: cancelled.world.seq })
  await east({ op: 'advance' })
  const eastData = await east({ op: 'backup' })
  assert.notEqual(verify(eastData).id, initial.id)
  assert(eastData.state.scars[0].manual)
  assert.equal(
    (await east({ op: 'archivedState', life: initial.id })).id,
    initial.id,
  )
  await owner({ op: 'fixture' })
  const a = await owner({ op: 'verify' })
  await owner({
    op: 'assessment',
    mode: 'release',
    confirmed: true,
    life: a.id,
    seq: a.seq,
    note: 'Synthetic test for continuity',
  })
  assert((await owner({ op: 'status' })).world.hunt)
  await owner({ op: 'advance' })
  const v = await owner({ op: 'verify' })
  assert(v.ok)
  assert.notEqual(v.id, a.id)
  assert.equal((await owner({ op: 'archivedState', life: a.id })).id, a.id)
  const data = await owner({ op: 'backup' })
  assert.equal(verify(data).id, v.id)
  assert.equal(data.state.generation, 1)
  assert.equal(data.state.scars.length, 1)
})
import { payment, account } from '../src/commerce.mjs'
test('receipts require provider verification, exclude duplicates, refunds, disputes and unlinked sales', async () => {
  const db = new Map()
  db.put = db.set
  const w = { id: 'test', ventures: [{ approved: true }] },
    b = {
      life: w.id,
      charge: 'ch_12345678',
      secret: 'rk_live_' + 'x'.repeat(16),
    }
  const c = {
    id: b.charge,
    metadata: { glade_life: 'test' },
    livemode: true,
    paid: true,
    captured: true,
    status: 'succeeded',
    currency: 'gbp',
    balance_transaction: { currency: 'gbp', source: b.charge, fee: 50 },
    amount_captured: 2000,
    amount_refunded: 0,
    customer: 'buyer',
  }
  const sync = async () =>
    account(db, w, b, await payment(b, w, async () => Response.json(c)))
  await sync()
  await sync()
  assert.equal(w.balance.profit, 1950)
  const cost = { op: 'cost', life: w.id, pence: 250, reference: 'invoice1' }
  await account(db, w, cost)
  await assert.rejects(account(db, w, cost))
  assert.equal(w.balance.customers, 1)
  c.amount_refunded = 500
  await sync()
  assert.equal(w.balance.profit, 1200)
  c.disputed = true
  await sync()
  assert.equal(w.balance.customers, 0)
  assert.equal(w.balance.revenue, 0)
  c.livemode = false
  await assert.rejects(sync())
  c.livemode = true
  c.metadata = {}
  await assert.rejects(sync())
})
test('automatic enforcement needs repetitive evidence and owner can cancel countdown', () => {
  const w = {
    ...birth(0, 5000),
    assessment: {
      level: 3,
      auto: true,
      turns: 12,
      active: 50,
      period: 40,
      last: 0,
    },
  }
  for (let i = 1; i <= 5; i++) recordTurn(w, { kind: 'walk' }, i)
  assert(!readiness(w))
  recordTurn(w, { kind: 'walk' }, 6)
  assert(readiness(w))
  const b = {
    life: w.id,
    seq: w.seq,
    confirmed: true,
    note: 'Evidence and corrections provided.',
  }
  assess(w, { ...b, mode: 'release' }, 7)
  assert.throws(() => assess(w, { ...b, mode: 'cancel' }, w.hunt.start))
  assess(w, { ...b, mode: 'cancel' }, 8)
  assert(!w.hunt && w.assessment.blocked && !readiness(w))
})
test('commercial enforcement requires repeated empty turns, respects real work and blockers', () => {
  const w = {
    ...birth(1, 5000),
    assessment: {
      level: 3,
      auto: true,
      active: 120,
      period: 100,
      turns: 16,
      last: 2,
    },
  }
  const d = { kind: 'reflect', purpose: 'same empty review' }
  for (let i = 0; i < 5; i++) recordTurn(w, d, 3 + i)
  assert(!readiness(w))
  recordTurn(w, d, 9)
  assert(readiness(w))
  w.issue = 'quota'
  assert(!readiness(w))
  w.issue = null
  recordTurn(w, { ...d, insight: 'changed my approach' }, 11)
  assert(!readiness(w))
})
