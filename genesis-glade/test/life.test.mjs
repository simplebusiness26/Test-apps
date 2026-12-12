import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Miniflare } from 'miniflare'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { createHash, randomBytes } from 'node:crypto'
import { birth, enact, migrate, publicView, propose } from '../src/state.mjs'
import {
  perform,
  meter,
  pacing,
  day,
  reset,
  prompt,
  decode,
} from '../src/brain.mjs'
import {
  calculate,
  validate,
  model,
  music,
  art,
  research,
} from '../src/tools.mjs'
const candidate = {
  name: 'Fixture',
  identity: 'Test fixture',
  goal: 'Test continuity',
  action: 'write',
  content: 'synthetic',
  memory: 'private fixture',
  title: 'Test',
  share: true,
}
test('closed language executes asserts, rejects JavaScript, excessive depth and non-finite numbers', () => {
  assert.deepEqual(
    calculate(
      'let r=2; a=pi*r^2; assert sqrt(16)==4; print round(a); assert 1==0',
    ).output,
    ['PASS', '13', 'FAIL'],
  )
  for (const src of [
    'print this',
    'fetch("https://example.org")',
    'print ' + '('.repeat(100) + '1' + ')'.repeat(100),
    'print 2/0',
    'while(1){}',
    'print constructor',
    'print sqrt(-1)',
  ])
    assert.throws(() => calculate(src))
})
test('validated activities and private records', async () => {
  let w = birth(1000, 380)
  for (const [action, content] of Object.entries({
    music: [
      [60, 1],
      [72, 2],
    ],
    model: [['sphere', '#ffeecc', 0, 0, 0, 1, 1, 1]],
    art: {
      background: '#ebdadd',
      shapes: [{ type: 'circle', color: '#bb5544', x: 24, y: 30, r: 8 }],
    },
    style: { fur: '#fedcba', hat: 'flower' },
    code: 'print 1+4',
    invention: 'test',
    diary: 'test',
    request: 'test',
    write: 'test',
    place: 'flower',
    rename: null,
  })) {
    const d = await perform(
      { ...candidate, action, content, share: action !== 'diary' },
      w,
      {},
    )
    const p = enact(w, d, 2000)
    w.seq++
    if (action === 'diary') assert.equal(p.work.content, 'test')
    assert.equal(w.born, 1000)
    assert(!JSON.stringify(publicView(w, 2300)).includes('private fixture'))
  }
  assert.equal(w.look.hat, 'flower')
  assert.equal(w.requests.length, 1)
  propose(w, {
    op: 'resolve',
    id: w.requests[0].id,
    approve: true,
    module: 'synth',
  })
  assert(w.tools.includes('synth'))
  assert.equal(
    validate({ ...candidate, action: 'synth', content: [44] }, w).kind,
    'music',
  )
  assert.throws(() => propose(w, { op: 'install', module: '__proto__' }))
  for (const a of [
    () => model([['box', '#eeddaa', 0, 200, 1, 1, 1, 2]]),
    () => music([[200, 1]]),
    () => art({ shapes: [] }),
    () => validate({ ...candidate, action: 'deploy' }, w),
    () => decode({ response: 'not json' }),
  ])
    assert.throws(a)
})
test('public search refuses URLs and sends only topic to trusted endpoint', async () => {
  await assert.rejects(() => research('http://localhost/'))
  const result = await research('pine', async (url, opts) => {
    assert.equal(new URL(url).hostname, 'en.wikipedia.org')
    assert.equal(opts.redirect, 'manual')
    return Response.json({
      query: {
        pages: [{ ns: 0, title: 'Pine', pageid: 5, extract: 'data only' }],
      },
    })
  })
  assert.equal(result[0].url, 'https://en.wikipedia.org/?curid=5')
})
test('budget, missing meter, compatibility and private state retention', () => {
  const w = birth(Date.now(), 380)
  assert(prompt(w, w.born).hold < 100)
  assert.equal(meter(null, 66).neurons, 66)
  assert.equal(
    meter({ prompt_tokens: 288, completion_tokens: 64 }, 66).neurons,
    4.364,
  )
  w.budget.used = 375
  assert.equal(pacing(w, w.born, 60), reset(w.born))
  assert.notEqual(day(w.born), day(reset(w.born)))
  w.schema = 1
  w.memory = 'retained'
  let next = migrate(w)
  assert.equal(next.schema, 2)
  assert.equal(w.schema, 1)
  assert.equal(next.memory, 'retained')
  assert.throws(() => migrate({ ...w, schema: 9 }))
})
test('workerd SQLite commissioning, identity, alarm, owner, public denial and restart', async (t) => {
  const dir = mkdtempSync(tmpdir() + '/glade-')
  const token = randomBytes(32).toString('hex'),
    hash = createHash('sha256').update(token).digest('hex')
  const config = {
    modules: true,
    script: readFileSync('dist/worker.mjs', 'utf8'),
    compatibilityDate: '2025-12-01',
    durableObjects: {
      LIFE: { className: 'Inhabitant', useSQLite: true },
      SAFE: { className: 'Vault', useSQLite: true },
    },
    durableObjectsPersist: dir,
    bindings: {
      BOOT_HASH: hash,
      BOOT_UNTIL: String(Date.now() + 30000),
      OWNER_HASH: hash,
      REV: 'test',
      SHARE: '380',
      ENABLED: '0',
    },
  }
  let mf = new Miniflare(config)
  t.after(async () => {
    await mf.dispose()
    rmSync(dir, { force: true, recursive: true })
  })
  const call = (p, op, auth = true) =>
    mf.dispatchFetch(
      'https://glade.test/' + p,
      op
        ? {
            method: 'POST',
            headers: auth ? { Authorization: 'Bearer ' + token } : {},
            body: JSON.stringify(op),
          }
        : {},
    )
  const admin = async (op, data = {}) =>
    (await call('api/creator', { op, ...data })).json()
  assert.equal((await call('api/world')).status, 503)
  assert.equal((await call('internal/commission', {}, false)).status, 404)
  assert.equal((await call('api/creator', {}, false)).status, 404)
  assert.equal((await call('api/world', {}, false)).status, 405)
  assert.equal((await call('internal/commission', {})).status, 200)
  assert.equal((await call('internal/commission', {})).status, 409)
  const before = await admin('status')
  assert(before.alarm)
  assert(before.world.id)
  assert.equal((await admin('pause')).type, 'pause')
  assert.equal(
    (await admin('install', { module: 'windmill' })).type,
    'installed',
  )
  assert.equal((await admin('checkpoint')).type, 'checkpoint')
  assert((await admin('verify')).ok)
  await mf.dispose()
  mf = new Miniflare({
    ...config,
    bindings: { ...config.bindings, REV: 'new' },
  })
  const after = await admin('status')
  assert.equal(after.world.born, before.world.born)
  assert.equal(after.world.id, before.world.id)
  assert.equal(after.world.objects[0].kind, 'windmill')
  assert.equal(after.world.calls, 0)
  assert.equal((await admin('backup')).events.length, 4)
  assert.equal((await (await call('api/history')).json()).entries.length, 1)
  assert((await admin('verify')).ok)
})

test('normalises one nested decision without inferring a verb or expanding authority', () => {
  const d = decode({
    choices: [
      {
        message: {
          content: JSON.stringify({
            ...candidate,
            action: { type: 'research', params: { topic: 'pine' } },
          }),
        },
      },
    ],
  })
  assert.equal(d.action, 'research')
  assert.equal(d.topic, 'pine')
  assert.throws(() => decode({ response: { action: { title: 'no verb' } } }))
  assert.throws(() =>
    decode({
      response: { site: 'lab', action: { type: 'walk', site: 'garden' } },
    }),
  )
  assert.throws(() =>
    validate(
      decode({ response: { ...candidate, action: { type: 'deploy' } } }),
      birth(1, 380),
    ),
  )
})

test('pocket notebook keeps voluntary pages separate from movement, always publishes diary entries', async () => {
  const w = birth(12345, 380)
  const d = await perform(candidate, w, {})
  enact(w, d, 12360)
  w.seq++
  const withBook = {
    ...candidate,
    action: 'walk',
    site: 'forest',
    page: { title: 'Fixture page', event: 1, content: 'A test reflection.' },
    piece: {
      action: 'music',
      title: 'Test notes',
      content: [60, 65],
      share: true,
    },
  }
  assert.equal((await perform(withBook, w, {})).pages, undefined)
  propose(w, { op: 'install', module: 'notebook' })
  const note = await perform(withBook, w, {})
  assert.equal(note.pages.length, 2)
  const saved = enact(w, note, 12400)
  assert.equal(saved.pages.length, 2)
  assert.equal(saved.pages[1].kind, 'music')
  assert(JSON.stringify(saved).includes('test reflection'))
  assert.equal(saved.kind, 'walk')
  const bad = await perform(
    {
      ...withBook,
      page: { ...withBook.page, event: 9999 },
      piece: { action: 'deploy' },
    },
    w,
    {},
  )
  assert.equal(bad.pages, undefined)
  const page = await perform(
    { ...withBook, page: { ...withBook.page, share: true } },
    w,
    {},
  )
  assert.equal(page.pages[0].event, 1)
})
test('notebook normalises optional event numbers and free text as public diary pages', async () => {
  const w = birth(12345, 380)
  enact(w, await perform(candidate, w, {}), 12360)
  w.seq++
  propose(w, { op: 'install', module: 'notebook' })
  const pageInput = (page) =>
    perform({ ...candidate, action: 'sit', page }, w, {})
  const a = await pageInput('A test sentence.')
  assert.equal(a.pages[0].share, true)
  assert.equal(a.pages[0].contextual, true)
  assert.equal(a.pages[0].event, 1)
  const b = await pageInput({
    text: 'A test sentence.',
    event: '#1',
    share: true,
  })
  assert.equal(b.pages[0].contextual, false)
  assert.equal(b.pages[0].share, true)
  const c = await pageInput({
    text: 'Rejected draft',
    event: '#200',
    share: true,
  })
  assert.equal(c.pageError, 'invalid_page')
  assert.equal(c.rejectedDrafts.page.text, 'Rejected draft')
  assert(!JSON.stringify(enact(w, c, 12400)).includes('Rejected draft'))
})
test('first private records, first shared records and operator work remain distinct', async () => {
  const w = birth(500, 380)
  propose(w, { op: 'request', text: 'Add a calculator' })
  assert.equal(w.firsts, undefined)
  let now = 1100
  for (const [action, share] of [
    ['diary', false],
    ['write', false],
    ['request', true],
    ['write', true],
    ['diary', true],
    ['diary', true],
  ]) {
    const d = await perform({ ...candidate, action, share }, w, {})
    enact(w, d, now++)
    w.seq++
  }
  assert.equal(w.firsts.diary.id, 1)
  assert.equal(w.firsts.creation.id, 2)
  assert.equal(w.firsts.request.id, 3)
  const view = publicView(w, now)
  assert.equal(view.firsts, undefined)
  assert.equal(view.milestones.diary.id, 1)
  assert.equal(view.milestones.creation.id, 4)
  assert.equal(view.milestones.request, undefined)
})
