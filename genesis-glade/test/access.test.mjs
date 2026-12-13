import { test } from 'node:test'
import assert from 'node:assert/strict'
import { grant, access, webSearch } from '../src/access.mjs'
import { proof } from '../src/proof.mjs'
test('scoped basic search, no token return, revocation, retained usage and isolation', async () => {
  const db = new Map()
  db.put = db.set
  db.transaction = (f) => f(db)
  const token = 'tvly-' + 'x'.repeat(24),
    owner = 'a'.repeat(64),
    b = { token, freeOnly: true }
  await assert.rejects(grant(db, 'west', owner, { token }))
  await grant(db, 'west', owner, b)
  assert(!JSON.stringify([...db]).includes(token))
  assert.equal((await access(db, 'east')).enabled, false)
  const search = (
    q = 'painting',
    send = async (url, init) => {
      assert.equal(url, 'https://api.tavily.com/search')
      assert.equal(init.redirect, 'manual')
      assert.equal(init.headers.Authorization, 'Bearer ' + token)
      assert.equal(JSON.parse(init.body).search_depth, 'basic')
      return Response.json({
        results: [
          {
            url: 'https://example.org/post',
            title: 'Example',
            content: 'Text',
          },
          { url: 'http://localhost', title: 'Invalid', content: 'Example' },
        ],
      })
    },
  ) => webSearch(db, 'west', owner, q, send)
  await assert.rejects(search('secret token'))
  const result = await search()
  assert.equal(result.length, 1)
  assert.equal(result[0].readable, false)
  await assert.rejects(
    search('test', async () =>
      Response.json({ results: [{ content: token }] }),
    ),
  )
  await grant(db, 'west', owner, { revoke: true })
  await assert.rejects(search())
  await grant(db, 'west', owner, b)
  assert.equal((await access(db, 'west')).used, 2)
  for (let i = 2; i < 5; i++) await search('painting ' + i)
  await assert.rejects(search('another query'), /permissions/)
})
test('sampled pixels respect layer order, clipping and round strokes', () => {
  const r = proof({
    background: '#ffffff',
    shapes: [
      { type: 'rect', color: '#000000', x: 0, y: 0, w: 50, h: 110 },
      {
        type: 'line',
        color: '#123456',
        x: 0,
        y: 0,
        x2: 100,
        y2: 100,
        width: 1,
      },
      { type: 'circle', x: 0, y: 0, r: 6, color: '#ffffff' },
    ],
  })
  assert.equal(r.foregroundPixels, 135)
  assert.equal(r.rows[0], '0111111100000000')
  assert.equal(r.rows[15], '1111111100000002')
})
import { releaseSite } from '../src/publishing.mjs'
test('hosting is pinned, explicitly approved and revocable, never serves code or private builds', async () => {
  const db = new Map()
  db.put = db.set
  const v = { id: 'east', seq: 10 },
    b = { life: v.id, ref: 5, publish: true }
  const d = {
    kind: 'develop',
    share: false,
    content: {
      files: { 'main.js': 'private source' },
      result: {
        status: 'ran',
        pages: [{ title: 'A', text: '<script>alert(1)</script>', links: [] }],
      },
    },
  }
  db.set(5, { decision: d, life: v.id })
  await assert.rejects(releaseSite(db, v, b, (x) => x))
  d.share = true
  await assert.rejects(releaseSite(db, v, { ...b, life: 'west' }, (x) => x))
  await releaseSite(db, v, b, (x) => x)
  assert(!db.get('site1:5').includes('<script>'))
  assert(!db.get('site1:5').includes('private source'))
  await assert.rejects(releaseSite(db, v, b, (x) => x))
  await releaseSite(db, v, { ...b, publish: false }, (x) => x)
  assert(!db.has('site1:5'))
  assert.equal(db.get(5).decision, d)
})
import { worldSearch } from '../src/access.mjs'
test('world library survives both slots and key rotation, checks gaps and monthly limit before network', async () => {
  const db = new Map()
  db.put = db.set
  db.transaction = (f) => f(db)
  let calls = 0
  const run = (b) =>
    worldSearch(db, 'a'.repeat(64), { slot: 1, ...b }, async () => {
      calls++
      return Response.json({
        results: [
          {
            url: 'https://example.org/',
            title: 'Spirals',
            content: 'research',
          },
        ],
      })
    })
  const grant = {
    op: 'grant',
    world: true,
    freeOnly: true,
    token: 'tvly-' + 'x'.repeat(24),
  }
  await run(grant)
  const read = { op: 'read', topic: 'golden spirals' }
  await assert.rejects(run(read))
  assert.equal(calls, 0)
  assert.equal(
    (
      await run({
        ...read,
        gap: 'Which formula generates this curve?',
        reason: 'No equation in the library',
      })
    ).cached,
    false,
  )
  assert.equal(
    (await run({ ...read, slot: 2, topic: 'spiral golden' })).cached,
    true,
  )
  await run({ ...grant, revoke: true })
  await run(grant)
  assert.equal((await run({ op: 'state', slot: 2 })).monthUsed, 1)
  assert.equal(
    (await run({ ...read, slot: 2, topic: 'Fibonacci spiral' })).cached,
    true,
  )
  db.get('webUse').total = 300
  await assert.rejects(
    run({
      ...read,
      topic: 'another topic',
      gap: 'Where are the new sources?',
      reason: 'Missing from the archive',
    }),
  )
  assert.equal(calls, 1)
})
