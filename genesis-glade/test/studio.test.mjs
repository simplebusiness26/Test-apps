import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  executeSnippet,
  recoverDraft,
  motion,
  readPDF,
  pdfSample,
} from '../src/studio.mjs'
import { birth, enact } from '../src/state.mjs'
import { perform, key, prompt } from '../src/brain.mjs'
import { sculpture, poseModel } from '../public/world.mjs'
import { sense, meadowPlants } from '../src/places.mjs'
const wasm = new WebAssembly.Module(
  readFileSync('node_modules/quickjs-wasi/quickjs.wasm'),
)
const piece = {
  action: 'code',
  title: 'Test',
  share: true,
  content: 'const twice=n=>n*2; print(twice(8))',
}
const base = {
  name: 'Fixture',
  goal: 'Test',
  identity: 'Test',
  memory: 'Test notes',
}
test('guest snippets in main and pocket actions run in WASM, preserving calculator language', async () => {
  const d = { kind: 'code', content: 'let a=2^3; print a' }
  await executeSnippet(d, wasm)
  assert.deepEqual(d.content.output, ['8'])
  const w = birth(1, 5000)
  w.tools = ['notebook']
  globalThis.GLADE_ENGINE = wasm
  const result = await perform({ ...base, ...piece }, w, {})
  assert.equal(result.kind, 'develop')
  assert.deepEqual(result.content.result.logs, ['16'])
  const main = await perform({ ...base, action: 'sit', piece }, w, {})
  const p = enact(w, main, 2)
  assert.equal(p.pages[0].kind, 'develop')
  assert.deepEqual(p.pages[0].content.result.logs, ['16'])
  const hidden = await perform(
    { ...base, action: 'walk', piece: { ...piece, share: false } },
    w,
    {},
  )
  assert(!enact(w, hidden, 3).pages)
})
test('recovery only accepts expressly shared prior code, runs the exact draft, allows later revisions', async () => {
  const row = {
    id: 3,
    type: 'decision',
    at: 1,
    decision: {
      pageError: 'invalid_piece',
      rejectedDrafts: { piece: { ...piece } },
    },
  }
  const recovered = await recoverDraft(row, wasm)
  assert.equal(recovered.content.files['main.js'], piece.content)
  assert.deepEqual(recovered.content.result.logs, ['16'])
  const db = new Map([[key(5), { recovered }]])
  const w = birth(1, 5000)
  w.seq = 5
  assert.equal(
    (
      await perform(
        { ...base, action: 'recall', file: 'main.js', ref: 5 },
        w,
        db,
      )
    ).recalled,
    piece.content,
  )
  globalThis.GLADE_ENGINE = wasm
  const update = await perform(
    {
      ...base,
      action: 'develop',
      title: 'Revision',
      ref: 5,
      content: { 'test.js': 'assert(twice(4)===8)' },
    },
    w,
    db,
  )
  assert.equal(update.content.result.checks, 1)
  row.decision.rejectedDrafts.piece.share = false
  await assert.rejects(recoverDraft(row, wasm))
})
test('PDF reader supports offsets, rejects invalid bytes, blocked hosts and redirects', async () => {
  const ai = {
    toMarkdown: async () => ({
      format: 'markdown',
      data: 'a'.repeat(8000) + 'end',
    }),
  }
  const reply =
    (s, status = 200) =>
    async () =>
      new Response(s, {
        status,
        headers: { 'content-type': 'application/pdf' },
      })
  const [a] = await readPDF(pdfSample, ai, 0, reply('%PDF-1'))
  assert.equal(a.document.next, 8000)
  assert.equal(
    (await readPDF(pdfSample, ai, 8000, reply('%PDF-1')))[0].excerpt,
    'end',
  )
  await assert.rejects(
    readPDF('https://localhost/x.pdf', ai, 0, reply('%PDF-1')),
  )
  await assert.rejects(readPDF(pdfSample, ai, 0, reply('not a PDF')))
  await assert.rejects(readPDF(pdfSample, ai, 0, reply('%PDF-1', 302)))
})
test('bounded model motion, shared meadow scene data and reassessment across locations', async () => {
  const parts = [['box', '#22ffaa', 0, 0, 0, 1, 1, 1]],
    tracks = motion([[0, 'z', 4, 90]], parts)
  assert.throws(() => motion([[1, 'x', 4, 90]], parts))
  const object = sculpture(parts)
  poseModel(object, tracks, 1)
  assert.equal(object.children[0].children[0].rotation.z, Math.PI / 2)
  const w = birth(1, 5000)
  w.site = 'meadow'
  assert.equal(sense(w, 1).flowers.length, meadowPlants.length)
  w.recent = ['home', 'lab', 'garden', 'forest', 'meadow'].map((site) => ({
    site,
    kind: 'walk',
  }))
  w.failedQueries = [{ topic: 'previous query' }]
  const s = prompt(w, 2).messages[0].content
  assert(s.includes('What changed') && s.includes('previous query'))
})
import { decode } from '../src/brain.mjs'
import { relatedTerms, investigate } from '../src/study.mjs'
test('untitled diary keeps exact authored words and validates privacy', async () => {
  const w = birth(1, 5000)
  const d = await perform(
    { ...base, action: 'diary', content: 'One two three four five six seven' },
    w,
    {},
  )
  assert.equal(d.title, 'One two three four five six')
  assert.equal(d.share, true)
  assert.equal(d.content, 'One two three four five six seven')
  assert.throws(
    () => enact(w, { ...d, content: 'password=abc123' }, 100),
    /text/,
  )
})
test('nested file maps, file lists and single programs reach isolated guest; paths still checked', async () => {
  globalThis.GLADE_ENGINE = wasm
  const w = birth(1, 5000)
  for (const files of [
    { 'main.js': 'print(8)' },
    [{ name: 'main.js', content: 'print(8)' }],
    { files: { 'main.js': 'print(8)' } },
    'print(8)',
  ]) {
    const d = await perform(
      decode({
        response: { ...base, action: { type: 'develop', params: { files } } },
      }),
      w,
      {},
    )
    assert.deepEqual(d.content.result.logs, ['8'])
  }
  await assert.rejects(
    perform(
      { ...base, action: 'develop', files: { '../main.js': 'print(1)' } },
      w,
      {},
    ),
    /program_format/,
  )
  assert.equal(
    (
      await perform(
        { ...base, action: 'recall', ref: 1 },
        { ...w, seq: 1 },
        { get: async () => ({ rejectedCode: 'abc' }) },
      )
    ).recalled,
    '"abc"',
  )
})
test('related terms expand discovery without equating distinct evidence', async () => {
  assert(relatedTerms('Fibonacci spirals').includes('golden'))
  assert(relatedTerms('leaf arrangement').includes('phyllotaxis'))
  const a = { title: 'Example', url: 'https://www.w3.org/', excerpt: 'same' }
  const d = { kind: 'research', content: 'Example' }
  await investigate(
    d,
    { repeatReason: 'check revisions' },
    {},
    {
      get: async (k) =>
        k.startsWith('src1:')
          ? 1
          : k === key(1)
            ? { decision: { articles: [a] } }
            : null,
    },
    key,
    async () => [a],
  )
  assert.equal(d.study.mode, 'verification requested')
  assert.equal(d.study.changedSinceFirst, false)
})
