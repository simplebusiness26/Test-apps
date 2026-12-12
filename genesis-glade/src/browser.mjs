import { safe } from './lab.mjs'
import { check, str } from './tools.mjs'

export const sample = 'https://developer.mozilla.org/en-US/docs/Web/JavaScript'
const engines = ['kitesurf', 'chromium']
const epoch = (t) => new Date(t).toISOString().slice(0, 10)
const reserveMs = 60000
// Three minutes per resident and two minutes of owner checks, leaving two
// minutes of the free account allowance unused. Count both browsers together.
export async function browserGate(db, b, now) {
  return db.transaction(async (tx) => {
    const date = epoch(now),
      old = await tx.get('browser')
    const state =
      old?.date === date
        ? old
        : {
            date,
            used: [0, 0, 0],
            pending: {},
            next: old?.next || 0,
            examples: {},
          }
    if (b.op === 'stats') return state
    if (b.op === 'start') {
      const i = b.slot
      if (
        ![0, 1, 2].includes(i) ||
        !engines.includes(b.engine) ||
        now < state.next ||
        state.used[i] + reserveMs > (i ? 180000 : 120000)
      )
        return { error: 'browser_limit' }
      const id = crypto.randomUUID()
      state.used[i] += reserveMs
      state.next = now + 11000
      state.pending[id] = { i, engine: b.engine }
      await tx.put('browser', state)
      return { id }
    }
    const hold = state.pending[b.id]
    if (!hold) return { error: 'expired' }
    delete state.pending[b.id]
    if (Number.isFinite(b.used) && b.used > 0)
      state.used[hold.i] += Math.ceil(b.used) - reserveMs
    if (hold.i === 0 && b.example) state.examples[hold.engine] = b.example
    if (b.limited) state.next = Math.max(state.next, now + 60000)
    await tx.put('browser', state)
    return { ok: true }
  })
}
export async function render(binding, gate, slot, engine, target) {
  const url = safe(target)
  check(
    url && engines.includes(engine) && (slot !== 0 || url === sample),
    'blocked_site',
  )
  check(typeof binding?.quickAction === 'function', 'browser_missing')
  const { id } = await gate({ op: 'start', slot, engine })
  check(id, 'browser_limit')
  const start = Date.now()
  let used,
    example,
    limited = false
  try {
    const host = new URL(url).hostname.replaceAll('.', '\\.')
    const response = await binding.quickAction('markdown', {
      url,
      ...(engine === 'kitesurf' ? { browser: 'kitesurf' } : {}),
      gotoOptions: { waitUntil: 'domcontentloaded', timeout: 10000 },
      allowRequestPattern: ['^https://' + host + '/'],
      rejectResourceTypes: ['image', 'media', 'font'],
    })
    used = Number(response.headers.get('x-browser-ms-used')) || null
    limited = response.status === 429
    check(response.ok, limited ? 'browser_limit' : 'browser_failed')
    const reader = response.body.getReader(),
      dec = new TextDecoder()
    let text = ''
    while (text.length < 160000) {
      const { done, value } = await reader.read()
      if (done) break
      text += dec.decode(value, { stream: true })
    }
    await reader.cancel()
    if (text.trim().startsWith('{')) {
      const body = JSON.parse(text)
      check(typeof body.result === 'string', 'browser_failed')
      text = body.result
    }
    const links = []
    for (const m of text.matchAll(/\[([^\]\n]{2,75})\]\(([^\s)]{2,240})\)/g)) {
      const u = safe(m[2], url)
      if (u && u !== url && !links.some((a) => a.url === u))
        links.push({ title: m[1], url: u })
      if (links.length === 10) break
    }
    const clean = text
      .replace(/\[([^\]\n]{1,180})\]\([^)\n]{1,650}\)/g, '$1')
      .replace(/[\u0000-\u001F\u202a-\u202e]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
    check(clean.length > 65, 'no_result')
    const title = str(text.match(/^#\s+(.+)$/m)?.[1] || url, 120)
    const excerpt = clean.slice(0, 4200)
    const timing = {
      engine,
      elapsed: Date.now() - start,
      used,
      characters: clean.length,
      links: links.length,
    }
    example = { ...timing, url, title, excerpt: excerpt.slice(0, 400) }
    return [{ url, title, excerpt, links, render: timing }]
  } catch (err) {
    if (/429|too many|rate limit/i.test(err.message)) limited = true
    throw Error(
      limited
        ? 'browser_limit'
        : err.message === 'no_result'
          ? 'no_result'
          : 'browser_failed',
    )
  } finally {
    await gate({ op: 'finish', id, used, example, limited })
  }
}
