import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash, randomBytes } from 'node:crypto'
import { Miniflare } from 'miniflare'
import { develop, browse } from '../src/lab.mjs'
import { ledger } from '../src/ledger.mjs'
import { feedback } from '../src/executive.mjs'
import { birth, enact, publicView } from '../src/state.mjs'
import { perform, day, prompt } from '../src/brain.mjs'
const binary = readFileSync('node_modules/quickjs-wasi/quickjs.wasm')
const wasm = new WebAssembly.Module(binary)
test('guest isolation, interruption, negative assertions, game and file revision', async () => {
  const a = await develop(
    {
      'main.js':
        'function build(){return [{title:"Door",text:"Open?",links:[["Yes",1]]},{title:"End",text:"Done"}]}',
      'test.js':
        'assert(typeof process==="undefined" && typeof fetch==="undefined");assert(build()[0].links[0][1]===1)',
    },
    {},
    wasm,
  )
  assert.equal(a.result.checks, 2)
  assert.equal(a.result.pages[1].text, 'Done')
  const b = await develop(
    { 'test.js': 'assert(false,"broken")' },
    a.files,
    wasm,
  )
  assert.equal(b.result.status, 'error')
  assert.match(
    (await develop({ 'main.js': 'while(true){}' }, {}, wasm)).result.error,
    /interrupted/,
  )
  await assert.rejects(develop({ '../escape': 'x' }, {}, wasm))
})
test('pooled limits include concurrent holds, prior spend, UTC reset and external consumption', () => {
  const t = Date.now(),
    b = {
      day: day(t),
      op: 'reserve',
      external: 864,
      prior: 4500,
      hold: 80,
      slot: 1,
      call: 2,
    }
  let r = ledger(null, b, t)
  assert(r.allowed)
  assert(!ledger(structuredClone(r.s), { ...b, slot: 2 }, t).allowed)
  r = ledger(r.s, { ...b, op: 'settle', cost: 12 }, t)
  assert(ledger(r.s, { ...b, slot: 2 }, t).allowed)
  assert(!ledger(null, { ...b, prior: 4960 }, t).allowed)
  assert(
    ledger(
      r.s,
      { ...b, prior: 0, external: 0, day: day(t + 86400000) },
      t + 86400000,
    ).s.total === 80,
  )
})
test('a repeated choice prompts reconsideration but never changes an action, private plans stay private', async () => {
  const w = birth(Date.now(), 5000)
  for (let i = 0; i < 4; i++) {
    const d = await perform(
      {
        action: 'sit',
        name: 'Test',
        memory: 'fixture',
        goal: 'test',
        identity: 'test',
        plan: { aim: 'secret aim', steps: ['ask'] },
        reflection: 'private reflection',
      },
      w,
      {},
    )
    assert.equal(enact(w, d, Date.now()).kind, 'sit')
    w.seq++
  }
  assert(feedback(w).reassess)
  assert(prompt(w, Date.now()).messages[0].content.includes('secret aim'))
  assert(!JSON.stringify(publicView(w, Date.now())).includes('secret aim'))
  await assert.rejects(browse({ action: 'visit', url: 'https://localhost/' }))
  await assert.rejects(
    browse(
      { action: 'visit', url: 'https://github.com/' },
      async () => new Response('', { status: 301 }),
    ),
  )
})
test('workerd two different lives, re-commission blocked, two replicas, independent requests and real WASM', async (t) => {
  const token = randomBytes(32).toString('hex'),
    hash = createHash('sha256').update(token).digest('hex')
  const mf = new Miniflare({
    modules: [
      {
        type: 'ESModule',
        path: 'worker.mjs',
        contents:
          "import engine from './quickjs.wasm';globalThis.GLADE_ENGINE=engine;" +
          readFileSync('dist/worker.mjs', 'utf8'),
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
  const a = await (await call({ op: 'verify' })).json(),
    b = await (await call({ op: 'verify' }, 2)).json()
  assert(a.ok && b.ok && a.id !== b.id)
  await call({ op: 'request', text: 'test' }, 2)
  assert.equal((await (await call({ op: 'status' })).json()).requests.length, 0)
  assert.equal(
    (await (await call({ op: 'status' }, 2)).json()).requests.length,
    1,
  )
  const lab = await (await call({ op: 'labCheck' })).json()
  assert.equal(lab.checks, 3, JSON.stringify(lab))
})
test('private self selection, explicit review, independent goals and voluntary reply', async () => {
  const w = birth(30, 5000)
  w.slot = 2
  w.peer = {
    born: 10,
    name: 'OtherResident',
    messages: [{ id: 1, content: 'Keep this private' }],
  }
  assert(!prompt(w, 40).messages[0].content.includes('OtherResident'))
  w.name = 'OtherResident'
  w.goal = 'same'
  w.identity = 'testing'
  assert.match(prompt(w, 50).messages[0].content, /Independent identity review/)
  const d = await perform(
    {
      action: 'message',
      content: 'Own response',
      replyTo: 1,
      goal: 'different',
      memory: 'fixture',
      interest: 'history',
    },
    w,
    {},
  )
  const p = enact(w, d, 60)
  assert(w.reviewedIdentity)
  assert.equal(w.name, 'OtherResident')
  assert.equal(w.answered, 1)
  assert(!JSON.stringify(p).includes('Own response'))
  assert.equal(w.interests[0].topic, 'history')
})
test('project forks require a published ID, preserve source, and run independently', async () => {
  const w = birth(50, 5000)
  const old = globalThis.GLADE_ENGINE
  globalThis.GLADE_ENGINE = wasm
  try {
    const base = { 'main.js': 'function sum(a,b){return a+b}' }
    w.peer = { id: 'other', builds: [{ id: 3 }] }
    w.fetchShared = async () => base
    const raw = {
      action: 'develop',
      title: 'test',
      name: 'Fixture',
      identity: 'Fixture',
      goal: 'test',
      memory: 'fixture',
      fork: 3,
      content: { 'test.js': 'assert(sum(3,4)===7)' },
    }
    await assert.rejects(perform({ ...raw, fork: 4 }, w, {}))
    const d = await perform(raw, w, {})
    assert.equal(d.content.result.checks, 1)
    assert.equal(d.parent.life, 'other')
    assert.equal(base['test.js'], undefined)
  } finally {
    globalThis.GLADE_ENGINE = old
  }
})
import { website } from '../public/site.mjs'
test('website output escapes text and rejects external destinations', () => {
  const html = website([
    {
      title: '<script>',
      text: '<img src=x>',
      color: '#871405',
      links: [
        ['Go', 0],
        ['Leave', 'https://example.org'],
      ],
    },
  ])
  assert(
    !html.includes('<script>') &&
      !html.includes('<img') &&
      !html.includes('example.org'),
  )
  assert(html.includes('href="#p0"'))
})
test('reading an indexed link, saving and revisiting the actual source excerpt', async () => {
  const w = birth(1, 5000)
  w.tabs = [
    { url: 'https://developer.mozilla.org/en-US/docs/Web', title: 'Docs' },
  ]
  const base = {
    name: 'Test',
    identity: 'Test',
    goal: 'Test',
    memory: 'fixture',
  }
  const d = await perform(
    { ...base, action: 'visit', link: 1 },
    w,
    {},
    async (url) => {
      assert.equal(url, w.tabs[0].url)
      return new Response(
        '<title>Docs</title><p>This is a documented result</p><a href="/en-US/docs/HTML">Next</a>',
        { headers: { 'Content-Type': 'text/html' } },
      )
    },
  )
  enact(w, d, 2)
  w.seq++
  assert(w.tabs[0].url.endsWith('HTML'))
  const read = await perform({ ...base, action: 'recall', ref: 1 }, w, {
    get: async () => ({ decision: d }),
  })
  assert.match(read.recalled, /documented result/)
})
