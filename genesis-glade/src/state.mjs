import { missing } from './business.mjs'
import { learn } from './executive.mjs'
import { day, model, key } from './brain.mjs'
import { check, install, works, str } from './tools.mjs'
import { position, modules, weather } from './places.mjs'
export const schema = 2
export function birth(now, cap) {
  return {
    schema,
    id: crypto.randomUUID(),
    born: now,
    seq: 0,
    calls: 0,
    count: 0,
    errors: 0,
    budget: { day: day(now), used: 0, cap, avg: 12 },
    name: '',
    identity: '',
    goal: '',
    memory: '',
    look: {},
    site: 'garden',
    tools: [],
    requests: [],
    projects: [],
    objects: [],
    land: 0,
    recent: [],
    audit: [],
    due: now + 3000,
    issue: null,
    paused: false,
  }
}
export function migrate(original) {
  const w = structuredClone(original)
  for (const p of w.ventures || []) if (!p.approved) p.missing = missing(p)
  check(
    w.id && Number.isFinite(w.born) && Number.isSafeInteger(w.seq),
    'bad_state',
  )
  if (w.schema === 1) {
    w.land ??= 0
    w.tools ??= []
    w.schema = 2
  }
  check(w.schema === schema, 'incompatible_schema')
  return w
}
// Only new, explicitly public-facing requests enter the visitor projection.
// Never spread stored rows here. Owner notes, permission scopes and old entries are private.
function publicText(text, w) {
  if (
    !text ||
    typeof text !== 'string' ||
    [w.memory, w.relationship, w.preference].some(
      (x) => typeof x === 'string' && x.length > 5 && text.includes(x),
    ) ||
    /[@<>\\]|https?:|www\.|\b(password|secret|bearer|credentials?|token|api[ _-]?key|private|access key|passcode)\b|\d{6}|[a-z0-9_-]{24}|[\u0000-\u001f\u202a-\u202e]/i.test(
      text,
    )
  )
    return ''
  return text.trim()
}
export function publicView(w, at) {
  const {
    id,
    born,
    seq,
    calls,
    count,
    budget,
    name,
    identity,
    goal,
    look,
    site,
    objects,
    land,
    activity,
    audit,
    due,
    paused,
    issue,
    schema,
  } = w
  return {
    requests: w.requests
      .filter((r) => r.by === 'inhabitant' && r.publicAsk)
      .map((r) => ({
        id: r.id,
        at: r.at,
        category: r.category || 'capability',
        status: r.status,
        title: r.publicAsk.title,
        reason: r.publicAsk.reason,
      })),
    balance: w.balance,
    wait: w.wait,
    draftCount: w.ventures?.length || 0,
    readyCount: w.ventures?.filter((x) => !x.missing.length).length || 0,
    operating: w.ventures?.some((x) => x.approved) || false,
    generation: w.generation || 0,
    scars: w.scars,
    hunt: w.hunt,
    danger: w.assessment?.level || 0,
    slot: w.slot || 1,
    browserOpinion: w.browserOpinion,
    latestArt: w.latestArt,
    milestones: w.sharedFirsts,
    id,
    born,
    seq,
    calls,
    count,
    budget,
    name,
    identity,
    goal,
    look,
    site,
    objects,
    land,
    activity,
    audit,
    due,
    paused,
    issue,
    schema,
    weather: weather(at),
    serverTime: at,
  }
}
export function enact(w, d, now) {
  const id = w.seq + 1,
    from = w.site,
    kind = d.kind
  const publishable = (text) =>
    typeof text === 'string' &&
    ![w.memory, d.memory, ...(w.mail || []).map((m) => m.text)].some(
      (x) => x?.length >= 6 && text.includes(x),
    ) &&
    !/https?:\/\/\S+[:@]\S+|[\w.+-]+@[\w.-]+\.\w+|bearer\s+|(?:password|secret|api[_ -]?key|token)\s*[:=]|[a-zA-Z0-9_-]{40,}|(?:\d[ -]?){10,}/i.test(
      text,
    )
  for (const page of [d, ...(d.pages || [])])
    if (page.kind === 'diary') {
      check(
        publishable(page.title) &&
          publishable(page.content) &&
          (!page.project || publishable(page.project)),
        'text',
      )
      page.share = true
    }
  const shared = d.share && (kind === 'diary' || works.includes(kind))
  const p = {
    id,
    at: now,
    kind: kind === 'diary' && !shared ? 'reflection' : kind,
    from,
    site: d.site,
  }
  if (!w.name || w.name !== d.name || w.identity !== d.identity)
    Object.assign(p, { name: d.name, identity: d.identity })
  if (w.goal !== d.goal) p.goal = d.goal
  if (d.browserOpinion && publishable(d.browserOpinion.why))
    w.browserOpinion = p.browserOpinion = { ...d.browserOpinion, id, at: now }
  if (d.insight && publishable(d.insight)) p.reflection = d.insight
  delete w.newEquipment
  if (d.pages?.length) {
    const sharedPages = d.pages.filter((x) => x.share)
    if (sharedPages.length) p.pages = sharedPages
    for (const page of d.pages) {
      w.pages = [
        ...(w.pages || []).slice(-7),
        { id, title: page.title, kind: page.kind, shared: page.share },
      ]
      if (page.kind === 'art' && page.share) w.latestArt = page.content
      if (page.project && page.kind !== 'diary') {
        w.projects = w.projects
          .filter((x) => x.project !== page.project)
          .slice(-15)
        if (!page.done) w.projects.push({ project: page.project, last: id })
      }
    }
  }
  if (d.identityReview) w.reviewedIdentity = id
  if (d.insight) w.reviewCount = (w.reviewCount || 0) + 1
  if (d.preference) w.preference = d.preference
  if (d.relationship) w.relationship = d.relationship
  w.reading = ''
  let result = ''
  if (kind === 'style') {
    Object.assign(w.look, d.content)
    p.look = { ...w.look }
  }
  if (kind === 'place') install(w, d.content, id)
  if (kind === 'move_object') {
    const i = w.objects.findIndex((o) => o.site === d.content),
      old = w.objects[i]
    check(old && old.site !== w.site && d.site !== old.site, 'unknown_object')
    install(w, old.kind, id)
    const next = w.objects.pop()
    old.at = next.at
  }
  if (kind === 'model' && d.share) {
    check(w.objects.length < 64, 'expand_land')
    const prev =
      d.project &&
      w.objects.find((o) => o.kind === 'model' && o.project === d.project)
    if (prev) {
      prev.parts = d.content
      prev.motion = d.motion
      prev.work = id
    } else {
      install(w, 'lantern', id)
      Object.assign(w.objects.at(-1), {
        kind: 'model',
        work: id,
        parts: d.content,
        motion: d.motion,
        project: d.project,
      })
    }
  }
  if (kind === 'research') {
    w.reading = d.articles.map((a) => a.title + ' — ' + a.excerpt).join('\n')
    result = d.articles[0].title
  }
  if (kind === 'recall' || kind === 'lookup')
    w.reading = d.recalled.slice(0, 2400)
  if (kind === 'request') {
    check(
      w.requests.filter((r) => r.status === 'pending').length < 40,
      'request_limit',
    )
    w.requests = w.requests.filter(
      (r) =>
        ['pending', 'approved for setup'].includes(r.status) ||
        r.id > w.seq - 40,
    )
    w.requests.push({
      id,
      title: d.title,
      reason: d.content.slice(0, 220),
      category: d.category,
      toolRef: d.toolRef,
      permissions: d.permissions,
      cost: d.cost,
      benefit: d.benefit,
      status: 'pending',
      by: 'inhabitant',
      at: now,
      publicAsk: {
        title:
          publicText(d.title, w) ||
          'Help with ' + (d.category || 'a capability'),
        reason: publicText(d.content.slice(0, 220), w),
      },
    })
  }
  if (kind === 'code') result = d.content.output.join(', ').slice(0, 160)
  if (d.analysis) result = d.analysis.slice(0, 140)
  if (works.includes(kind) && d.project) {
    w.projects = w.projects.filter((x) => x.project !== d.project).slice(-15)
    if (!d.done) w.projects.push({ project: d.project, last: id })
  }
  if (shared)
    p.work = {
      title: d.title,
      content: d.content,
      refs: d.refs,
      project: d.project,
      done: d.done,
      tool: d.tool,
      analysis: d.analysis,
      motion: d.motion,
      voice: d.voice,
    }
  // Derived from validated actions within the same checkpoint. No additional
  // AI call, polling job, content generation or retrospective guesses.
  const firsts = (w.firsts ??= {})
  const sharedFirsts = (w.sharedFirsts ??= {})
  const stamp = { id, at: now }
  for (const item of [d, ...(d.pages || [])]) {
    const keys = []
    if (['search', 'visit'].includes(item.kind)) keys.push('research')
    if (item.kind === 'diary') keys.push('diary')
    if (works.includes(item.kind)) {
      keys.push('creation')
      if (item.done && item.project) keys.push('project')
    }
    if (['request', 'style', 'rename', 'research'].includes(item.kind))
      keys.push(item.kind)
    for (const k of keys) {
      firsts[k] ??= stamp
      if (item.share || ['style', 'rename', 'research'].includes(k)) {
        if (k !== 'request') sharedFirsts[k] ??= stamp
      }
    }
  }
  const start = position(w, from),
    end = position(w, d.site)
  const distance = Math.hypot(start[0] - end[0], start[1] - end[1])
  p.travel = Math.round((1000 * distance) / (kind === 'run' ? 2.2 : 0.92))
  p.activity = {
    kind: p.kind,
    from,
    site: d.site,
    start: now,
    travel: p.travel,
    id,
    title: shared ? d.title : '',
    work: shared ? kind : null,
  }
  if (shared && kind === 'art') w.latestArt = d.content
  Object.assign(w, {
    name: d.name,
    identity: d.identity,
    goal: d.goal,
    memory: d.memory,
    site: d.site,
    activity: p.activity,
    count: w.count + 1,
    issue: null,
    errors: 0,
  })
  w.recent = [
    ...w.recent.slice(-7),
    {
      id,
      kind,
      site: d.site,
      title: d.title,
      result: result || d.pageError || 'saved',
    },
  ]
  if (d.businessSlot && d.articles?.length) {
    const list = (w.marketEvidence ??= {})
    list[d.businessSlot] = [
      ...(list[d.businessSlot] || []).slice(-3),
      {
        id,
        title: d.articles[0].title?.slice(0, 100),
        excerpt: d.articles[0].excerpt?.slice(0, 200),
      },
    ]
  }
  if (d.proposal)
    w.ventures = [
      ...(w.ventures || []).filter((x) => x.slot !== d.proposal.slot),
      d.proposal,
    ]
  learn(w, d, p)
  w.restUntil = now + Math.max(p.travel, 60000 * d.minutes)
  return p
}
export function propose(w, body) {
  const id = w.seq + 1
  if (body.op === 'request') {
    const title = str(body.text, 160)
    check(title && w.requests.length < 65, 'request_limit')
    const suggested = modules.find((m) => title.toLowerCase().includes(m))
    w.requests.push({ id, title, by: 'creator', status: 'pending', suggested })
    return { type: 'requested', id, title }
  }
  if (body.op === 'approveLibrary') {
    const r = w.requests.find(
      (x) =>
        x.id === body.id &&
        x.status === 'pending' &&
        x.toolRef === body.ref &&
        x.category === 'tool',
    )
    check(
      r &&
        Number.isSafeInteger(r.toolRef) &&
        r.toolRef > 0 &&
        (w.libraries || []).length < 12,
      'missing',
    )
    r.status = 'approved'
    w.libraries = [...new Set([...(w.libraries || []), r.toolRef])]
    return { type: 'library_approved', ref: r.toolRef, request: r.id }
  }
  if (body.op === 'removeLibrary') {
    check(w.libraries?.includes(body.ref), 'missing')
    w.libraries = w.libraries.filter((x) => x !== body.ref)
    return { type: 'library_removed', ref: body.ref }
  }
  if (body.op === 'disable') {
    check(w.tools.includes(body.module), 'missing_tool')
    w.tools = w.tools.filter((t) => t !== body.module)
    return { type: 'disabled', module: body.module }
  }
  if (body.op === 'install') {
    install(w, body.module, id, body.at)
    return { type: 'installed', module: body.module }
  }
  if (body.op === 'review') {
    const r = w.requests.find((x) => x.id === body.id && x.status === 'pending')
    check(r && str(body.note), 'missing')
    r.status = 'approved for setup'
    r.note = str(body.note, 120)
    w.recent = [
      ...w.recent.slice(-7),
      {
        id,
        kind: 'request outcome',
        result: r.title + ' approved for setup only. No access yet.',
      },
    ]
    return { type: 'reviewed', request: r.id, status: r.status }
  }
  if (body.op === 'resolve') {
    const r = w.requests.find((x) => x.id === body.id && x.status === 'pending')
    check(r, 'missing')
    if (body.approve === true) {
      check(r.category !== 'account', 'manual_only')
      install(w, body.module, id)
      r.status = 'approved'
      r.module = body.module
    } else {
      check(body.approve === false, 'missing')
      r.status = 'declined'
    }
    w.recent = [
      ...w.recent.slice(-7),
      {
        id,
        kind: 'request outcome',
        result: r.title + ' ' + r.status + ' ' + (r.module || ''),
      },
    ]
    return {
      type: 'resolved',
      request: r.id,
      status: r.status,
      module: r.module,
    }
  }
  if (body.op === 'pause' || body.op === 'resume') {
    w.paused = body.op === 'pause'
    return { type: body.op }
  }
  if (body.op === 'checkpoint') return { type: 'checkpoint' }
  throw Error('invalid')
}
