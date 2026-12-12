import { check } from './tools.mjs'
import { safe } from './lab.mjs'
const enc = new TextEncoder()
const cap = 12
const date = () => new Date().toISOString().slice(0, 10)
async function params(hash, id, iv) {
  check(/^[a-f0-9]{64}$/.test(hash), 'permissions')
  const bytes = await crypto.subtle.digest(
    'SHA-256',
    enc.encode('glade:search:v1:' + hash),
  )
  const key = await crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, [
    'encrypt',
    'decrypt',
  ])
  return [{ name: 'AES-GCM', iv, additionalData: enc.encode(id) }, key]
}
// Per-life grant. No credentials in events, snapshots, model input or responses.
export async function grant(db, id, hash, b) {
  if (b.revoke === true) {
    await db.delete('webGrant')
    return
  }
  check(
    b.freeOnly === true &&
      typeof b.token === 'string' &&
      /^tvly-[A-Za-z0-9_-]{16,160}$/.test(b.token),
    'permissions',
  )
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const sealed = await crypto.subtle.encrypt(
    ...(await params(hash, id, iv)),
    enc.encode(b.token),
  )
  await db.put('webGrant', { id, iv, sealed })
}
export async function access(db, id) {
  const g = await db.get('webGrant'),
    u = await db.get('webUse')
  return { enabled: g?.id === id, used: u?.day === date() ? u.used : 0, cap }
}
export async function webSearch(db, id, hash, query, send = fetch) {
  check(
    typeof query === 'string' &&
      /^[\p{L}0-9 -]{2,72}$/u.test(query) &&
      !/[a-z0-9]{24}|\d{7}|password|secret|token|bearer|tvly-/i.test(query),
    'topic_only',
  )
  const g = await db.transaction(async (tx) => {
    const s = await access(tx, id)
    check(s.enabled && s.used < cap, 'permissions')
    const item = await tx.get('webGrant')
    await tx.put('webUse', { day: date(), used: s.used + 1 })
    return item
  })
  const token = new TextDecoder().decode(
    await crypto.subtle.decrypt(...(await params(hash, id, g.iv)), g.sealed),
  )
  const res = await send('https://api.tavily.com/search', {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
    headers: {
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      query,
      topic: 'general',
      search_depth: 'basic',
      auto_parameters: false,
      max_results: 4,
      include_answer: false,
      include_raw_content: false,
      include_images: false,
    }),
  })
  check(res.ok && res.body, 'source_unavailable')
  const r = res.body.getReader(),
    decoder = new TextDecoder()
  let t = ''
  for (;;) {
    let { value, done } = await r.read()
    if (done) break
    t += decoder.decode(value, { stream: true })
    if (t.length > 96000) {
      await r.cancel()
      throw Error('article_limit')
    }
  }
  check(!t.includes(token), 'source_unavailable')
  const items = []
  for (const x of (JSON.parse(t).results || []).slice(0, 4)) {
    try {
      const u = new URL(x.url)
      if (
        u.protocol !== 'https:' ||
        u.port ||
        u.username ||
        u.password ||
        u.href.length > 380 ||
        typeof x.content !== 'string' ||
        !x.content.trim() ||
        typeof x.title !== 'string'
      )
        continue
      u.hash = ''
      if ([x.content, x.title, u.href].some((v) => v.includes(token))) continue
      items.push({
        url: u.href,
        readable: !!safe(u.href),
        title: x.title.slice(0, 120),
        excerpt: x.content.slice(0, 900),
      })
    } catch {}
  }
  check(items.length, 'no_result')
  return items
}
