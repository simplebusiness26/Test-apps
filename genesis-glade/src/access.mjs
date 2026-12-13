import { check } from './tools.mjs'
import { safe } from './lab.mjs'
const enc = new TextEncoder()
const cap = 5
const world = 'glade-world-v1'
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
// World grant. No credentials in events, snapshots, model input or responses.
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

export async function access(db, id = world, slot = 1) {
  const g = await db.get('webGrant')
  const u = await db.get('webUse')
  const today = date()
  const used = u?.day === today ? u.slots[slot - 1] : 0
  return {
    enabled: g?.id === id,
    used,
    cap,
    monthUsed: u?.month === today.slice(0, 7) ? u.total : 0,
    monthCap: 300,
    world: true,
  }
}
export function signature(q) {
  return [
    ...new Set(
      q
        .toLowerCase()
        .normalize('NFKC')
        .replace(/[^\p{L}0-9]+/gu, ' ')
        .trim()
        .split(' ')
        .filter(
          (t) =>
            !['the', 'and', 'of', 'a', 'for', 'in', 'on', 'about'].includes(t),
        )
        .map((t) => t.replace(/(spiral|sunflower|pattern|formula)s$/, '$1')),
    ),
  ]
    .sort()
    .join(' ')
}
export async function worldSearch(db, hash, b, send = fetch) {
  const slot = b.slot
  check([1, 2].includes(slot), 'permissions')
  if (b.op === 'grant') {
    check(b.world === true, 'permissions')
    await grant(db, world, hash, b)
    return access(db, world, slot)
  }
  if (b.op === 'state') return access(db, world, slot)
  check(
    b.op === 'read' && typeof b.topic === 'string' && b.topic.length <= 72,
    'topic_only',
  )
  check(
    !/[@:/]|\d{7}|tvly-|password|secret|token|bearer/i.test(b.topic),
    'topic_only',
  )
  b.topic = b.topic
    .replace(/['’&.,()?!+]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  const sig = signature(b.topic)
  check(sig, 'topic_only')
  const name = 'source:' + sig
  const saved = await db.get(name)
  if (!saved) {
    const alias = sig
      .replace(/\bfibonacci\b/g, 'golden')
      .replace(/\bphyllotaxy\b/g, 'phyllotaxis')
    const similar = await db.get('alias:' + signature(alias))
    if (similar && (!b.reason || !b.gap || Date.now() - similar.at < 86400000))
      return { articles: similar.articles, cached: true, at: similar.at }
  }
  const reason = String(b.reason || '').trim()
  if (
    saved &&
    (!reason || Date.now() - saved.at < 86400000 || saved.reason === reason)
  )
    return { articles: saved.articles, cached: true, at: saved.at }
  if (
    !b.gap ||
    b.gap.trim().length < 15 ||
    signature(b.gap) === sig ||
    reason.length < 12 ||
    signature(reason) === sig
  ) {
    if (saved) return { articles: saved.articles, cached: true, at: saved.at }
    throw Error('missing_text')
  }
  const articles = await webSearch(db, world, hash, b.topic, send, slot)
  const at = Date.now()
  const record = { articles, at, reason }
  const alias = signature(
    sig
      .replace(/\bfibonacci\b/g, 'golden')
      .replace(/\bphyllotaxy\b/g, 'phyllotaxis'),
  )
  await db.transaction(async (tx) => {
    await tx.put(name, record)
    if (/\bspiral\b|\bphyllotaxis\b/.test(alias))
      await tx.put('alias:' + alias, record)
    await tx.put('edition:' + at + ':' + sig, record)
  })
  return { articles, cached: false, at }
}
export async function webSearch(db, id, hash, query, send = fetch, slot = 1) {
  check(
    typeof query === 'string' &&
      /^[\p{L}0-9 -]{2,72}$/u.test(query) &&
      !/[a-z0-9]{24}|\d{7}|password|secret|token|bearer|tvly-/i.test(query),
    'topic_only',
  )
  const g = await db.transaction(async (tx) => {
    const s = await access(tx, id, slot)
    check(s.enabled && s.used < cap && s.monthUsed < s.monthCap, 'permissions')
    const item = await tx.get('webGrant')
    const today = date()
    const u = await tx.get('webUse')
    const slots = u?.day === today ? [...u.slots] : [0, 0]
    slots[slot - 1]++
    const lock = 'attempt:' + signature(query)
    const last = await tx.get(lock)
    check(!last || Date.now() - last > 3600000, 'permissions')
    await tx.put(lock, Date.now())
    await tx.put('webUse', {
      day: today,
      month: today.slice(0, 7),
      total: s.monthUsed + 1,
      slots,
    })
    return item
  })
  let token
  try {
    token = new TextDecoder().decode(
      await crypto.subtle.decrypt(...(await params(hash, id, g.iv)), g.sealed),
    )
  } catch {
    throw Error('search_decryption')
  }
  const res = await send('https://api.tavily.com/search', {
    method: 'POST',
    redirect: 'manual',
    signal: AbortSignal.timeout(22000),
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
  }).catch((e) => {
    const msg = String(e.message)
    const category = [
      'timeout',
      'redirect',
      'dns',
      'network',
      'connection',
      'blocked',
      'invocation',
      'subrequest',
      'tls',
      'internal',
      'resolve',
      'header',
      'fetch',
    ].find((x) => msg.toLowerCase().includes(x))
    throw Error('search_' + (category || 'transport'))
  })
  if (!res.ok) throw Error('search_http_' + res.status)
  check(res.body, 'source_unavailable')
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
