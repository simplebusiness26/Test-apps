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
  assert.deepEqual(lab.chart, [2, 4, 6])
  assert((await (await call({ op: 'index' })).json()).complete)
  assert((await call({ op: 'reply', text: 'private test' })).ok)
  assert.equal(
    (await (await call({ op: 'status' })).json()).mail[0].text,
    'private test',
  )
  assert.equal((await (await call({ op: 'status' }, 2)).json()).mail.length, 0)
})
test('private self selection, explicit review, independent goals and voluntary reply', async () => {
  const w = birth(30, 5000)
  w.slot = 2
  w.peer = {
    born: 10,
    name: 'OtherResident',
    messages: [{ id: 1, content: 'Keep this private' }],
  }
  assert(prompt(w, 40).messages[0].content.includes('OtherResident'))
  assert(!prompt(w, 40).messages[0].content.includes('Keep this private'))
  w.workstation = true
  w.name = 'OtherResident'
  w.goal = 'same'
  w.identity = 'testing'
  assert.match(prompt(w, 50).messages[0].content, /Independent identity review/)
  const d = await perform(
    {
      action: 'plan',
      name: 'Vesper',
      identity: 'Founder',
      proposal: {
        product: 'Fixture',
        customers: 'Test buyers',
        pricing: 'Trial',
      },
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
  assert.equal(w.name, 'Vesper')
  assert.equal(w.ventures.length, 1)
  const reply = await perform(
    { action: 'message', content: 'Own response', replyTo: 1, memory: 'reply' },
    { ...w, workstation: false },
    {},
  )
  enact(w, reply, 70)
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
import { propose } from '../src/state.mjs'
test('visitor board shows voluntary requests and outcomes, never creator ideas, secret fields or old private records', async () => {
  const w = birth(1, 5000)
  propose(w, { op: 'request', text: 'Owner only idea' })
  w.requests.push({
    id: 91,
    by: 'inhabitant',
    title: 'old private title',
    status: 'pending',
  })
  w.seq = 2
  const base = {
    name: 'Fixture',
    identity: 'Test',
    goal: 'Test',
    memory: 'Test private',
    action: 'request',
    category: 'building',
    title: 'Cottage',
    content: 'I would like a place to visit.',
    permissions: 'read files',
  }
  enact(w, await perform(base, w, {}), 3)
  w.seq++
  const a = publicView(w, 4).requests
  assert.deepEqual(a, [
    {
      id: 3,
      at: 3,
      category: 'building',
      status: 'pending',
      title: base.title,
      reason: base.content,
    },
  ])
  assert.equal(w.objects.length, 0)
  propose(w, { op: 'resolve', id: 3, approve: true, module: 'cottage' })
  assert.equal(w.objects[0].kind, 'cottage')
  assert.equal(publicView(w, 5).requests[0].status, 'approved')
  enact(
    w,
    await perform(
      {
        ...base,
        category: 'account',
        title: 'user@example.com',
        content: 'credential token abcdefgh',
      },
      w,
      {},
    ),
    6,
  )
  const pub = JSON.stringify(publicView(w, 7).requests)
  assert(
    !/example.com|abcdefgh|read files|Test private|Owner only|old private/.test(
      pub,
    ),
  )
})
import { indexEvent, retrieve, notebook } from '../src/study.mjs'
import { key } from '../src/brain.mjs'
test('private index rebuilt from immutable events, cached repeats, independent refresh, voluntary publication', async () => {
  const w = birth(1, 5000),
    m = new Map()
  m.put = m.set
  m.list = ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix)))
  const add = async (d) => {
    const row = { decision: d, id: ++w.seq, at: 5 }
    m.set(key(row.id), row)
    await indexEvent(m, row)
  }
  await add({
    kind: 'research',
    content: 'Golden angle',
    articles: [
      {
        title: 'Golden spiral',
        url: 'https://en.wikipedia.org/?curid=1',
        excerpt: 'evidence',
      },
    ],
  })
  const base = {
    name: 'Test',
    goal: 'Golden angle',
    memory: 'private',
    identity: 'Test',
    action: 'research',
    topic: 'golden   ANGLE',
  }
  let calls = 0
  const send = async () => {
    calls++
    return Response.json({
      query: {
        pages: [
          { ns: 0, pageid: 1, title: 'Golden spiral', extract: 'updated' },
        ],
      },
    })
  }
  const d = await perform(base, w, m, send)
  assert(d.study.cached)
  assert.equal(calls, 0)
  assert.equal(d.study.newSources, 0)
  await add(d)
  assert.equal((await retrieve(m, w, 'golden'))[0].times, 2)
  assert.equal((await notebook(m, { search: 'evidence' }, key)).notes.length, 2)
  assert.equal(m.list({ prefix: 'shared1:' }).size, 0)
  const f = await perform(
    {
      ...base,
      repeatReason: 'Verify a change',
      publishStudy: 'Only this',
      finding: 'hidden',
    },
    w,
    m,
    send,
  )
  await add(f)
  assert.equal(calls, 1)
  assert.equal(m.get('stats1').sources, 1)
  assert.deepEqual(
    [...m.list({ prefix: 'shared1:' }).values()],
    [{ id: 3, at: 5, text: 'Only this' }],
  )
})
test('real QuickJS experiment, dataset mount, documentation, deletion, invalid chart', async () => {
  const a = await develop(
    {
      'src/double.js': 'function double(x){return 2*x}',
      'docs/test.md': 'experiment',
      'data/series.json': '[[2010,1],[2011,5]]',
      'main.js':
        'plot(JSON.parse(readFile("data/series.json")).map(x=>double(x[1])))',
    },
    {},
    wasm,
  )
  assert.deepEqual(a.result.chart, [2, 10])
  const b = await develop(
    { 'docs/test.md': null, 'main.js': 'plot([1,NaN])' },
    a.files,
    wasm,
  )
  assert(!b.files['docs/test.md'] && a.files['docs/test.md'])
  assert.equal(b.result.status, 'error')
})
test('dataset is limited to official read-only series', async () => {
  const [a] = await browse(
    { service: 'data', topic: 'forest FRA' },
    async (url) => {
      assert(
        url.startsWith(
          'https://api.worldbank.org/v2/country/FRA/indicator/AG.LND.FRST.ZS?',
        ),
      )
      return Response.json([
        {},
        [{ indicator: { value: 'Forest' }, date: '2001', value: 3 }],
      ])
    },
  )
  assert.equal(a.excerpt, '[[2001,3]]')
  await assert.rejects(browse({ service: 'data', topic: 'forest localhost' }))
})
test('cross-topic article retrieval before search and manual library review with immutable source', async () => {
  const w = birth(1, 5000),
    m = new Map()
  m.put = m.set
  const base = {
    name: 'Test',
    identity: 'Test',
    goal: 'Test',
    memory: 'fixture',
  }
  for (const title of ['Fibonacci sequence', 'Phyllotaxis']) {
    const row = {
      id: ++w.seq,
      decision: {
        kind: 'research',
        content: title,
        articles: [
          { title, url: 'https://example.com/' + w.seq, excerpt: 'original' },
        ],
      },
    }
    m.set(key(row.id), row)
    await indexEvent(m, row)
  }
  const d = await perform(
    { ...base, action: 'research', topic: 'Fibonacci sequence in phyllotaxis' },
    w,
    m,
    () => {
      throw Error('network')
    },
  )
  assert.equal(d.articles.length, 2)
  assert(d.study.cached)
  const pending = {
    ...base,
    action: 'request',
    title: 'Math',
    content: 'Reuse an arithmetic function',
    category: 'tool',
    toolRef: 3,
  }
  await assert.rejects(perform(pending, w, m))
  m.set(key(++w.seq), {
    decision: {
      kind: 'develop',
      content: await develop(
        {
          'lib.js': 'function add(x){return x+1}',
          'main.js': 'print(add(2))',
          'test.js': 'assert(add(1)===2)',
        },
        {},
        wasm,
      ),
    },
  })
  enact(w, await perform(pending, w, m), 5)
  w.seq++
  assert.throws(() => propose(w, { op: 'approveLibrary', id: 4, ref: 2 }))
  const use = {
    ...base,
    action: 'develop',
    title: 'test',
    content: { 'main.js': 'print(add(7))' },
    libraryRef: 3,
  }
  await assert.rejects(perform(use, w, m))
  propose(w, { op: 'approveLibrary', id: 4, ref: 3 })
  const old = globalThis.GLADE_ENGINE
  try {
    globalThis.GLADE_ENGINE = wasm
    assert.deepEqual((await perform(use, w, m)).content.result.logs, ['8'])
  } finally {
    globalThis.GLADE_ENGINE = old
  }
  propose(w, { op: 'removeLibrary', ref: 3 })
  await assert.rejects(perform(use, w, m))
})
test('peer library and personal correspondence stay separate', async () => {
  const w = birth(1, 5000),
    base = {
      name: 'Test',
      identity: 'Test',
      goal: 'Test',
      memory: 'fixture',
      action: 'lookup',
    }
  w.fetchLibrary = async () => ({ items: [{ text: 'shared' }] })
  const db = {
    list: async () =>
      new Map([['a', { id: 2, type: 'correspondence', text: 'private' }]]),
  }
  assert.match(
    (await perform({ ...base, scope: 'letters' }, w, db)).recalled,
    /private/,
  )
  assert.doesNotMatch(
    (await perform({ ...base, scope: 'library' }, w, db)).recalled,
    /private/,
  )
  for (const service of ['textbooks', 'classics', 'courses']) {
    const [a] = await browse({ service, topic: 'geometry' }, async () =>
      Response.json({
        query: {
          search: [{ title: 'Geometry/Section A', snippet: '<b>Data</b>' }],
        },
      }),
    )
    assert(a.readable && a.excerpt === 'Data')
  }
})
