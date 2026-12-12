import { check, calculate, str } from './tools.mjs'
import { develop, safe } from './lab.mjs'

export async function executeSnippet(d, engine) {
  if (d.kind !== 'code') return
  if (
    d.tool ||
    !/(?:=>|\b(?:const|function|while|for|var)\b|\b(?:console|Math)\.|[{}])/.test(
      d.content,
    )
  ) {
    try {
      d.content = calculate(d.content)
      return
    } catch (e) {
      if (d.tool || !/\bprint\s*\(/.test(d.content)) throw e
    }
  }
  d.content = await develop({ 'main.js': d.content }, {}, engine)
  d.kind = 'develop'
  if (d.content.result.status !== 'ran') d.done = false
}

export async function recoverDraft(row, engine) {
  const p = row?.decision?.rejectedDrafts?.piece
  check(
    row?.type === 'decision' &&
      row.decision.pageError === 'invalid_piece' &&
      p?.action === 'code' &&
      p.share === true &&
      str(p.title) &&
      typeof p.content === 'string' &&
      p.content.length < 3201,
    'invalid',
  )
  const content = await develop({ 'main.js': p.content }, {}, engine)
  check(
    content.result.status === 'ran' && content.result.logs.length,
    'program_format',
  )
  return {
    kind: 'develop',
    title: str(p.title, 72),
    content,
    share: true,
    done: p.done === true,
    recoveredFrom: row.id,
    authoredAt: row.at,
  }
}

export function motion(tracks, parts) {
  check(
    Array.isArray(tracks) && tracks.length > 0 && tracks.length <= 8,
    'model_format',
  )
  const seen = new Set()
  return tracks.map((track) => {
    check(Array.isArray(track) && track.length === 4, 'model_format')
    const [part, axis, period, angle] = track
    check(
      Number.isInteger(part) &&
        parts[part] &&
        ['x', 'y', 'z'].includes(axis) &&
        Number.isFinite(period) &&
        period >= 1 &&
        period <= 60 &&
        Number.isFinite(angle) &&
        Math.abs(angle) <= 360 &&
        !seen.has(part + axis),
      'model_format',
    )
    seen.add(part + axis)
    return [part, axis, period, angle]
  })
}
export const pdfSample =
  'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf'
export async function readPDF(
  target,
  ai,
  offset = 0,
  send = fetch,
  diagnostic = {},
) {
  const url = safe(target)
  check(
    url &&
      (/\.pdf$/i.test(url) ||
        /^https:\/\/arxiv\.org\/pdf\/\d{4}\.\d{4,5}(?:v\d+)?$/.test(url)),
    'blocked_site',
  )
  check(Number.isSafeInteger(offset) && offset >= 0 && offset < 500000, 'range')
  diagnostic.stage = 'binding'
  check(ai?.toMarkdown, 'source_unavailable')
  diagnostic.stage = 'download'
  const res = await send(url, {
    redirect: 'manual',
    signal: AbortSignal.timeout(12000),
    headers: {
      Accept: 'application/pdf',
      'User-Agent':
        'GladeResearch/3.0 (+https://genesis-glade.ai-seo.workers.dev/)',
    },
  })
  check(
    ((diagnostic.status = res.status), res.ok) &&
      res.body &&
      /^application\/pdf\b/i.test(res.headers.get('content-type')),
    'source_unavailable',
  )
  const cap = 3000000,
    reader = res.body.getReader(),
    parts = []
  let size = 0
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    size += value.length
    if (size > cap) {
      await reader.cancel()
      throw Error('article_limit')
    }
    parts.push(value)
  }
  const blob = new Blob(parts, { type: 'application/pdf' })
  check((await blob.slice(0, 5).text()) === '%PDF-', 'source_unavailable')
  diagnostic.stage = 'conversion'
  const raw = await ai.toMarkdown([{ name: 'paper.pdf', blob }])
  const result = Array.isArray(raw) ? raw[0] : raw
  diagnostic.stage = 'text'
  check(
    result?.format !== 'error' && typeof result?.data === 'string',
    'source_unavailable',
  )
  const text = result.data.trim().replace(/[\u0000-\u0008\u202a-\u202e]/g, ' ')
  const excerpt = text.slice(offset, offset + 8000)
  check(excerpt.trim(), 'no_result')
  return [
    {
      url,
      title: str(
        text.match(/^# (.+)$/m)?.[1] || new URL(url).pathname.split('/').pop(),
        120,
      ),
      excerpt,
      document: {
        offset,
        length: text.length,
        next:
          offset + 8000 < Math.min(text.length, 500000) ? offset + 8000 : null,
      },
    },
  ]
}
