import { str, check } from './tools.mjs'
// Rebuildable versioned index. Event rows alone are authoritative.
const norm = (s) =>
  String(s || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
const words = (s) => [
  ...new Set(
    norm(s)
      .split(' ')
      .filter((t) => t.length > 3 && t.length < 36),
  ),
]
// Expand retrieval only. Similar topics are not proof of identical evidence.
const concepts = [
  ['phyllotaxis', 'phyllotaxy', 'leaf arrangement', 'primordia'],
  ['golden spiral', 'fibonacci spiral', 'golden spirals', 'fibonacci spirals'],
  ['golden ratio', 'divine proportion', 'golden mean'],
  ['sunflower', 'sunflowers'],
]
export function relatedTerms(q) {
  const text = ' ' + norm(q) + ' '
  const direct = words(q)
  const extra = concepts
    .filter((group) => group.some((x) => text.includes(' ' + x + ' ')))
    .flatMap((group) => words(group.join(' ')))
  return [...new Set([...direct.slice(0, 6), ...extra, ...direct])].slice(0, 12)
}
const pad = (n) => String(n).padStart(10, '0')
const link = (s) => String(s).split('#')[0].replace(/\/$/, '').slice(0, 380)
const query = (service, topic) =>
  'q1:' +
  service +
  ':' +
  (service.startsWith('visit') ? link(topic) : norm(topic))
export async function investigate(d, raw, w, db, key, run) {
  const service =
    d.kind === 'research'
      ? 'wiki'
      : d.kind === 'visit'
        ? raw.engine === 'pdf' ||
          /\.pdf$|^https:\/\/arxiv\.org\/pdf\//i.test(
            raw.url || w.tabs?.[raw.link - 1]?.url || '',
          )
          ? 'visit-pdf-' + (Number.isSafeInteger(raw.offset) ? raw.offset : 0)
          : ['chromium', 'kitesurf'].includes(raw.engine)
            ? 'visit-' + raw.engine
            : 'visit'
        : [
              'web',
              'data',
              'papers',
              'repos',
              'classics',
              'textbooks',
              'courses',
              'docs',
              'books',
              'packages',
            ].includes(raw.service)
          ? raw.service
          : 'news'
  const topic = str(
    d.kind === 'research'
      ? d.content
      : service.startsWith('visit')
        ? raw.url || w.tabs?.[raw.link - 1]?.url
        : raw.topic,
    240,
  )
  check(topic, 'topic_only')
  d.study = { service, topic, reason: str(raw.repeatReason, 140) }
  const direct =
    service.startsWith('visit') && (await db.get?.('src1:' + link(topic)))
  const prev = await db.get?.(query(service, topic))
  if (direct) d.study.seenAt = direct
  if (prev) {
    d.study.previous = prev.id
    if (!d.study.reason) {
      const row = await db.get(key(prev.id))
      check(row?.decision?.articles, 'unknown_ref')
      d.study.cached = true
      d.articles = row.decision.articles
    }
  }
  if (!d.articles && service === 'web') {
    const matches = await retrieve(db, w, topic)
    const terms = relatedTerms(topic)
    for (const hit of matches) {
      const prior = (await db.get(key(hit.id)))?.decision
      if (!prior?.articles?.length) continue
      const known = new Set(relatedTerms([hit.topic, ...hit.titles].join(' ')))
      const common = terms.filter((t) => known.has(t))
      if (!common.length) continue
      d.related = [...new Set([...(d.related || []), hit.id])]
      const inspected =
        w.recent?.some((x) => x.id > hit.id && x.kind === 'recall') ||
        w.reading?.includes(prior.articles[0].title)
      if (
        (common.length === terms.length || common.length >= 2) &&
        (!inspected || !d.study.reason || !d.gap)
      ) {
        d.study.cached = true
        d.study.previous = hit.id
        d.articles = prior.articles.slice(0, 3)
        break
      }
    }
  }
  // Resolve composite queries from documents already in this notebook. Require
  // all significant words to be covered by prior titles; never invent a result.
  if (!d.articles && service === 'wiki' && !d.study.reason && db.get) {
    const wanted = norm(topic)
      .split(' ')
      .filter((x) => !['in', 'of', 'the', 'and', 'a', 'on', 'for'].includes(x))
    const matches = await retrieve(db, w, topic),
      covered = new Set(),
      articles = [],
      ids = []
    for (const hit of matches) {
      const prior = (await db.get(key(hit.id)))?.decision
      if (prior?.kind !== 'research') continue
      for (const a of prior.articles) {
        const terms = norm(a.title).split(' ')
        if (wanted.some((x) => terms.includes(x) && !covered.has(x))) {
          terms.forEach((x) => covered.add(x))
          articles.push(a)
          ids.push(hit.id)
        }
      }
    }
    if (
      articles.length &&
      articles.length <= 3 &&
      wanted.length &&
      wanted.every((x) => covered.has(x))
    ) {
      d.articles = articles
      d.study.cached = true
      d.study.combinedFrom = ids
      d.related = [...new Set([...(d.related || []), ...ids])]
    }
  }
  if (!d.articles) d.articles = await run()
  const seen = new Set()
  for (const a of d.articles)
    if (!(await db.get?.('src1:' + link(a.url)))) seen.add(link(a.url))
  d.study.newSources = seen.size
  d.study.mode = d.study.cached
    ? 'retrieval'
    : seen.size
      ? 'new sources'
      : d.study.reason
        ? 'verification requested'
        : 'same sources'
  if (!seen.size && !d.study.cached) {
    let changed = false,
      comparable = true
    for (const a of d.articles) {
      const first = await db.get?.('src1:' + link(a.url))
      const old =
        first &&
        (await db.get(key(first)))?.decision?.articles?.find(
          (x) => link(x.url) === link(a.url),
        )
      if (!old?.excerpt || !a.excerpt) comparable = false
      else if (norm(old.excerpt) !== norm(a.excerpt)) changed = true
    }
    if (comparable) d.study.changedSinceFirst = changed
  }
}
export async function indexEvent(tx, { id, at, decision: d }) {
  if (!d) return

  if (!d.articles && !d.finding && !d.gap && !d.publishStudy) return
  const service = d.study?.service || (d.kind === 'research' ? 'wiki' : d.kind)
  const topic =
    d.study?.topic ||
    (d.content && d.kind === 'research' && d.content) ||
    d.topic ||
    d.articles?.[0]?.title ||
    d.project ||
    d.goal
  const k = query(service, topic),
    prior = await tx.get(k),
    sources = [],
    related = new Set(d.related || [])
  if (prior) related.add(prior.id)
  let fresh = 0
  for (const a of d.articles || []) {
    const key = 'src1:' + link(a.url),
      first = await tx.get(key)
    if (first) related.add(first)
    else {
      await tx.put(key, id)
      fresh++
    }
    sources.push({ title: a.title, url: a.url, first: first || id })
  }
  const entry = {
    id,
    at,
    topic,
    service,
    sources,
    fresh,
    attempt: (prior?.attempt || 0) + 1,
    related: [...related],
    project: d.project,
    finding: d.finding || d.insight,
    interpretation: !!d.finding,
    gap: d.gap,
    questions: d.intent?.questions,
    cached: d.study?.cached,
    mode: d.study?.mode,
    changedSinceFirst: d.study?.changedSinceFirst,
    reason: d.study?.reason,
    document: d.articles?.[0]?.document,
    excerpt: d.articles?.[0]?.excerpt?.slice(0, 180),
  }
  await tx.put('note1:' + pad(id), entry)
  if (d.articles) await tx.put(k, { id, attempt: entry.attempt })
  const stats = (await tx.get('stats1')) || {
    version: 1,
    notes: 0,
    sources: 0,
    reused: 0,
  }
  stats.notes++
  stats.sources += fresh
  if (sources.length && !fresh) stats.reused++
  stats.last = id
  await tx.put('stats1', stats)
  for (const term of words(
    [
      topic,
      d.project,
      ...sources.map((a) => a.title),
      entry.finding,
      entry.gap,
    ].join(' '),
  ).slice(0, 16)) {
    const ids = (await tx.get('word1:' + term)) || []
    await tx.put('word1:' + term, [id, ...ids.slice(0, 7)])
  }
  if (d.publishStudy)
    await tx.put('shared1:' + pad(id), { id, at, text: d.publishStudy })
}
export async function retrieve(tx, w, search) {
  const stat = await tx.get('stats1')
  if (!stat) return []
  const terms = relatedTerms(
    search ||
      [
        w.failedQueries?.at(-1)?.topic,
        w.intent?.questions,
        w.goal,
        w.intent?.aim,
        w.memory,
      ].join(' '),
  )
  const scores = new Map(search ? [] : [[stat.last, 20]])
  if (!search) {
    const last = await tx.get('note1:' + pad(stat.last))
    for (const id of last?.related.slice(-2) || []) scores.set(id, 3)
  }
  for (const t of terms)
    for (const n of (await tx.get('word1:' + t)) || [])
      scores.set(n, (scores.get(n) || 0) + 1)
  const out = [],
    seen = new Set()
  for (const [id] of [...scores]
    .sort((a, b) => b[1] - a[1] || b[0] - a[0])
    .slice(0, 9)) {
    const a = await tx.get('note1:' + pad(id))
    if (!a || seen.has(norm(a.topic))) continue
    seen.add(norm(a.topic))
    out.push({
      id,
      topic: a.topic,
      mode: a.mode,
      changedSinceFirst: a.changedSinceFirst,
      times: a.attempt,
      newSources: a.fresh,
      cached: a.cached,
      related: a.related.slice(-3),
      titles: a.sources.map((x) => x.title.slice(0, 55)),
      evidence: a.excerpt,
      document: a.document,
      finding: a.finding?.slice(0, 200),
      gap: a.gap || a.questions?.[0],
      project: a.project,
    })
    if (out.length === 3) break
  }
  return out
}
export async function notebook(db, b, key) {
  const end = Number(b.before) || 1e10
  check(Number.isSafeInteger(end) && end > 0, 'range')
  const rows = [
    ...(
      await db.list({
        prefix: 'note1:',
        ...(end < 1e10 ? { end: 'note1:' + pad(end) } : {}),
        reverse: true,
        limit: 12,
      })
    ).values(),
  ]
  const notes = []
  for (const n of rows) {
    const articles = (await db.get(key(n.id)))?.decision?.articles
    const data = { ...n, articles }
    if (
      !b.search ||
      norm(JSON.stringify(data)).includes(norm(str(b.search, 80)))
    )
      notes.push(data)
  }
  return { notes, before: rows.length === 12 ? rows.at(-1).id : null }
}

// Project only bibliographic metadata, never the notebook, interpretation,
// draft, raw search response or private correspondence.
export function researchCard(d) {
  if (!d?.articles?.length) return
  const text = (x) =>
    typeof x === 'string' &&
    !/https?:|www\.|@|[<>]|[a-z0-9_-]{32}|\b(password|token|secret|bearer|api key)\b/i.test(
      x,
    )
      ? str(x, 130)
      : ''
  const sources = []
  for (const a of d.articles) {
    const title = text(a.title)
    if (!title) continue
    let url
    try {
      const u = new URL(a.url)
      if (
        u.protocol === 'https:' &&
        !u.username &&
        !u.password &&
        !u.port &&
        (/^(?:en\.wikipedia\.org|api\.worldbank\.org)$/.test(u.hostname) ||
          safe(u.href))
      ) {
        if (u.hostname === 'en.wikipedia.org' && /^\?curid=\d+$/.test(u.search))
          url = u.origin + '/?curid=' + u.searchParams.get('curid')
        else if (
          u.hostname === 'api.worldbank.org' &&
          /^\/v2\/country\/[A-Z]{3}\/indicator\/[A-Z.0-9]+$/.test(u.pathname)
        )
          url = u.origin + u.pathname + '?format=json&per_page=60'
        else url = safe(u.href)
      }
    } catch {}
    sources.push({ title, ...(url ? { url } : {}) })
  }
  const topic =
    text(d.study?.topic) ||
    text(d.kind === 'research' ? d.content : d.topic) ||
    sources[0]?.title
  if (!topic) return
  const previous = d.study?.previous
  return {
    topic,
    sources,
    reused: !!d.study?.cached,
    previous: Number.isSafeInteger(previous) ? previous : undefined,
    newSources: d.study?.newSources,
    engine: d.articles[0]?.render?.engine,
  }
}
import { safe } from './lab.mjs'
