import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Inhabitant, Vault } from '../src/worker.mjs'
import { birth, propose } from '../src/state.mjs'
import { perform, day, reset, key } from '../src/brain.mjs'
import { readFileSync } from 'node:fs'
// Synthetic inputs are used only in this isolated unit test. Never import into the Worker.
class Store {
  data = new Map()
  async get(k) {
    return structuredClone(this.data.get(k))
  }
  async put(k, v) {
    if (typeof k === 'string') {
      this.data.set(k, structuredClone(v))
      return
    }
    for (const [key, value] of Object.entries(k)) await this.put(key, value)
  }
  async transaction(cb) {
    const snapshot = structuredClone(this.data)
    try {
      return await cb(this)
    } catch (e) {
      this.data = snapshot
      throw e
    }
  }
  async delete(k) {
    this.data.delete(k)
  }
  async getAlarm() {
    return this.timer
  }
  async setAlarm(t) {
    this.timer = t
  }
  async deleteAlarm() {
    this.timer = null
  }
}
const act = {
  name: 'Fixture',
  identity: 'Test',
  goal: 'Test',
  memory: 'First',
  action: 'code',
  title: 'Test',
  content: 'let a=4; print a^2; assert a+1==5',
  project: 'Series',
  share: true,
}
test('interrupted model call, failed action, recovery, migration, work continuation and budget reset', async (t) => {
  let now = Date.UTC(2026, 11, 12, 8)
  t.mock.method(Date, 'now', () => now)
  const db = new Store(),
    archive = new Store(),
    backup = new Vault({ storage: archive })
  const env = {
    ENABLED: '1',
    SHARE: 380,
    SAFE: {
      get: () => ({ fetch: (u, arg) => backup.fetch(new Request(u, arg)) }),
      idFromName: (x) => x,
    },
  }
  let trial = 0
  env.AI = {
    run: async (_, payload) => {
      trial++
      if (trial === 1) throw Error('network error')
      if (trial === 2)
        return { response: JSON.stringify({ ...act, action: 'deploy' }) }
      if (trial === 4) assert(payload.messages[0].content.includes('First'))
      return {
        usage: { prompt_tokens: 700, completion_tokens: 130 },
        response: JSON.stringify(
          trial === 3
            ? act
            : {
                ...act,
                memory: 'Second',
                content: 'print 4*4; assert 4*4==16',
                done: true,
              },
        ),
      }
    },
  }
  let life = new Inhabitant({ storage: db }, env)
  await life.fetch(new Request('https://local/commission', { method: 'POST' }))
  const start = await db.get('life')
  for (let i = 1; i <= 4; i++) {
    now = db.timer
    life = new Inhabitant({ storage: db }, env)
    await life.alarm()
    const w = await db.get('life')
    assert.equal(w.born, start.born)
    assert.equal(w.id, start.id)
    assert.equal(w.count, Math.max(0, i - 2))
    assert.equal(w.seq, (await archive.get('latest')).seq)
    assert.equal(w.seq, await db.get('copied'))
    assert.equal(w.audit.at(-1).trigger, 'alarm')
    if (i === 3) {
      assert.equal(w.projects[0].last, 4)
      assert.equal((await db.get(key(4))).decision.content.output[0], '16')
    }
  }
  const w = await db.get('life')
  assert.equal(w.audit.at(-2).memoryOut, w.audit.at(-1).memoryIn)
  assert.equal(w.memory, 'Second')
  assert.equal(w.projects.length, 0)
  w.schema = 1
  await db.put('life', w)
  now = db.timer
  await life.alarm()
  assert.equal((await db.get('checkpoint:6')).schema, 1)
  const next = await db.get('life')
  assert.equal(next.schema, 2)
  assert.equal(next.memory, 'Second')
  next.budget.used = 379
  await db.put('life', next)
  now = db.timer
  await life.alarm()
  assert.equal(trial, 4)
  assert.equal(db.timer, reset(now))
  now = db.timer
  await life.alarm()
  const resumed = await db.get('life')
  assert.equal(trial, 5)
  assert.equal(resumed.budget.day, day(now))
  assert.equal(resumed.id, start.id)
  assert.equal(resumed.born, start.born)
  assert.equal(resumed.seq, 7)
  assert.equal((await archive.get(key(4))).decision.memory, 'First')
  assert.equal((await archive.get(key(7))).decision.memory, 'Second')
  await assert.rejects(() =>
    backup.fetch(
      new Request('https://local/push', {
        method: 'POST',
        body: JSON.stringify({
          w: { ...resumed, id: 'other' },
          row: { id: 7, life: 'other' },
        }),
      }),
    ),
  )
  assert.equal((await archive.get('latest')).id, start.id)
})
test('installation, rejection, removal and revision do not mutate the previous work', async () => {
  const w = birth(1, 380)
  w.seq = 1
  propose(w, { op: 'request', text: 'add a calculator' })
  w.seq++
  propose(w, { op: 'resolve', id: 2, approve: true, module: 'calculator' })
  w.seq++
  const got = await perform(
    { ...act, action: 'calculator', content: '2^10' },
    w,
    {},
  )
  assert.equal(got.content.output[0], '1024')
  propose(w, { op: 'disable', module: 'calculator' })
  w.seq++
  await assert.rejects(() =>
    perform({ ...act, action: 'calculator', content: '2^10' }, w, {}),
  )
  assert.equal(got.content.output[0], '1024')
  propose(w, { op: 'request', text: 'another tool' })
  w.seq++
  propose(w, { op: 'resolve', id: 5, approve: false })
  assert.equal(w.requests.at(-1).status, 'declined')
})
test('editable GLB includes nine animated clips with joint targets', () => {
  const b = readFileSync('assets/Glade.glb')
  assert.equal(b.readUInt32LE(), 0x46546c67)
  const doc = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)))
  assert.equal(doc.animations.length, 9)
  assert(doc.animations.every((a) => a.channels.length >= 30))
  assert(doc.nodes.some((n) => n.name === 'Head'))
  assert(doc.meshes.length > 10)
})
test('owner notebook recovery honours chosen rest and runs at most once per UTC day through the alarm', async (t) => {
  let now = Date.UTC(2026, 11, 12, 8)
  t.mock.method(Date, 'now', () => now)
  const db = new Store(),
    store = new Store(),
    vault = new Vault({ storage: store })
  let calls = 0
  const env = {
    ENABLED: '1',
    SHARE: 380,
    SAFE: {
      get: () => ({ fetch: (u, arg) => vault.fetch(new Request(u, arg)) }),
      idFromName: (x) => x,
    },
    AI: {
      run: async (_, p) => {
        calls++
        if (calls === 2)
          assert.match(p.messages[0].content, /earlier notebook submission/)
        return {
          usage: { prompt_tokens: 900, completion_tokens: 120 },
          response: JSON.stringify({
            ...act,
            action: 'sit',
            minutes: calls === 1 ? 5 : 0,
            page: { event: 999, content: 'Fixture' },
          }),
        }
      },
    },
  }
  const life = new Inhabitant({ storage: db }, env)
  const owner = (body) =>
    life.fetch(
      new Request('https://local/owner', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    )
  await life.fetch(new Request('https://local/commission', { method: 'POST' }))
  assert.equal((await owner({ op: 'install', module: 'notebook' })).status, 200)
  now = db.timer
  await life.alarm()
  const v = await db.get('life')
  assert.equal((await owner({ op: 'repairNotebook', id: v.seq })).status, 409)
  now = v.restUntil + 1
  assert.equal((await owner({ op: 'repairNotebook', id: v.seq })).status, 200)
  assert.equal((await owner({ op: 'repairNotebook', id: v.seq })).status, 409)
  assert.equal(calls, 1)
  now = db.timer
  await life.alarm()
  assert.equal(calls, 2)
  assert.equal(
    (await owner({ op: 'repairNotebook', id: (await db.get('life')).seq }))
      .status,
    409,
  )
})
