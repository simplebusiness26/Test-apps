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
      assert.equal(init.redirect, 'error')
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
  for (let i = 2; i < 12; i++) await search()
  await assert.rejects(search(), /permissions/)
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
