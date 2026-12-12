import { test } from 'node:test'
import assert from 'node:assert/strict'
import { browserGate, render, sample } from '../src/browser.mjs'
import { birth, enact, publicView } from '../src/state.mjs'
import { perform, key } from '../src/brain.mjs'
const fixture = {
  name: 'Test',
  identity: 'Test',
  goal: 'Test',
  memory: 'sensitive memory',
}
test('both engines isolate headers, block private addresses, limit calls across residents, account for reservations', async () => {
  const db = new Map()
  db.put = db.set
  db.transaction = (f) => f(db)
  let now = 1000,
    calls = 0
  const gate = (b) => browserGate(db, b, now)
  const mock = {
    quickAction: async (a, o) => {
      assert.equal(a, 'markdown')
      assert.equal(o.browser, calls++ ? undefined : 'kitesurf')
      assert(!o.cookies && !o.headers && !o.authenticate)
      assert(new RegExp(o.allowRequestPattern[0]).test(sample))
      assert(
        !new RegExp(o.allowRequestPattern[0]).test(
          'https://developer.mozilla.org.evil.invalid/',
        ),
      )
      return new Response(
        '# Read\n' +
          'Research '.repeat(20) +
          '[Help](/en-US/docs/Web) [ignore](http://localhost/)',
        { headers: { 'x-browser-ms-used': '1500' } },
      )
    },
  }
  await assert.rejects(
    render(mock, gate, 1, 'kitesurf', 'https://127.0.0.1/admin'),
  )
  const [a] = await render(mock, gate, 1, 'kitesurf', sample)
  assert.equal(a.links.length, 1)
  await assert.rejects(render(mock, gate, 2, 'chromium', sample))
  now += 12000
  await render(mock, gate, 2, 'chromium', sample)
  assert.deepEqual((await gate({ op: 'stats' })).used, [0, 1500, 1500])
  for (let i = 0; i < 3; i++) {
    now += 12000
    const r = await gate({ op: 'start', slot: 1, engine: 'chromium' })
    assert.equal(!!r.id, i < 2)
  }
})
test('notes require genuine references, opinions only follow evidence, diary cannot publish memory', async () => {
  const w = birth(2, 5000)
  const note = {
    ...fixture,
    action: 'note',
    topic: 'Tests',
    finding: 'A result',
    related: [1],
  }
  w.seq = 1
  await assert.rejects(perform(note, w, new Map()))
  const m = new Map([
    [key(1), { decision: { articles: [{ title: 'Tests' }] } }],
  ])
  const d = await perform(note, w, m)
  assert.equal(d.finding, note.finding)
  const data = {
    ...fixture,
    action: 'sit',
    browserOpinion: { choice: 'both', why: 'One example is insufficient' },
    reflection: 'I reflected.',
  }
  assert(!(await perform(data, w, m)).browserOpinion)
  w.comparison = { chromium: {}, kitesurf: {} }
  const p = enact(w, await perform(data, w, m), 10)
  assert.equal(p.reflection, data.reflection)
  assert.equal(publicView(w, 15).browserOpinion.choice, 'both')
  assert.throws(() =>
    enact(
      w,
      { ...d, kind: 'diary', title: 'Entry', content: fixture.memory },
      12,
    ),
  )
  assert(!JSON.stringify(p).includes('sensitive memory'))
})
import { researchCard } from '../src/study.mjs'
test('recover earlier topics with safe source links without disclosing notebook contents', () => {
  const a = {
    kind: 'research',
    content: 'Golden angle',
    articles: [
      {
        title: 'Golden spiral',
        url: 'https://en.wikipedia.org/?curid=42',
        excerpt: 'sensitive',
      },
    ],
    memory: 'sensitive',
    finding: 'sensitive',
    gap: 'sensitive',
  }
  const b = researchCard(a)
  assert.equal(b.topic, 'Golden angle')
  assert.equal(b.sources[0].url, a.articles[0].url)
  assert(!JSON.stringify(b).includes('sensitive'))
  a.study = { topic: 'Golden angle', previous: 4, cached: true, newSources: 0 }
  a.articles.push(
    { title: 'Not a link', url: 'javascript:alert(1)' },
    { title: 'Unknown host', url: 'https://untrusted.invalid?q=sensitive' },
  )
  const c = researchCard(a)
  assert(c.reused && c.previous === 4 && c.newSources === 0)
  assert.equal(c.sources.filter((x) => x.url).length, 1)
  assert(!JSON.stringify(c).includes('sensitive'))
})
