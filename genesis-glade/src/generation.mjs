import { check, str, works } from './tools.mjs'
import { birth } from './state.mjs'
const eventKey = (n) => 'event:' + String(n).padStart(10, '0')
export const levels = [
  'Dormant',
  'Warning',
  'Approaching',
  'Critical danger',
  'Extinction',
]
export function extract(row) {
  return [row?.decision, row?.recovered, ...(row?.decision?.pages || [])]
    .filter((x) => works.includes(x?.kind))
    .map((x) => ({
      id: row.id,
      life: row.life,
      title: x.title,
      kind: x.kind,
      project: x.project,
      content: x.content,
      motion: x.motion,
      voice: x.voice,
      done: x.done,
      share: x.share,
    }))
}
export async function shelf(db, before = 1e10, ref) {
  if (ref) {
    check(Number.isSafeInteger(ref) && ref > 0, 'unknown_ref')
    const row = await db.get(eventKey(ref))
    if (row?.type === 'succession')
      return {
        id: ref,
        life: row.death.id,
        kind: 'legacy',
        content: row.legacy,
      }
    return extract(row)[0] || null
  }
  check(Number.isSafeInteger(before) && before > 0, 'range')
  const rows = [
    ...(
      await db.list({
        prefix: 'event:',
        reverse: true,
        end: eventKey(Math.min(9999999999, before)),
        limit: 16,
      })
    ).values(),
  ]
  return {
    items: rows
      .flatMap((r) =>
        r.type === 'succession'
          ? [{ id: r.id, kind: 'legacy', title: r.death.name }]
          : extract(r),
      )
      .map((x) => [x.id, x.kind, x.title, x.content?.result?.status]),
    before: rows.length === 16 ? rows.at(-1).id : null,
  }
}
export function privateStore(db, w) {
  if (!w.generation) return db
  const local = (k) =>
    k.startsWith('event:') || k.startsWith('shared1:')
      ? k
      : 'generation:' + w.id + ':' + k
  return {
    get: async (k) => {
      const v = await db.get(local(k))
      return k.startsWith('event:') && v?.life !== w.id ? undefined : v
    },
    put: (k, v) => db.put(local(k), v),
    list: async (opts) => {
      const out = await db.list({
        ...opts,
        prefix: local(opts.prefix),
        ...(opts.end ? { end: local(opts.end) } : {}),
      })
      return opts.prefix === 'event:'
        ? new Map([...out].filter(([, v]) => v.life === w.id))
        : out
    },
  }
}
export function blocked(w) {
  return !!(
    w.wait ||
    w.issue ||
    w.paused ||
    w.requests.some(
      (r) =>
        r.by === 'inhabitant' &&
        ['pending', 'approved for setup'].includes(r.status),
    ) ||
    w.assessment?.blocked
  )
}
export function readiness(w) {
  const a = w.assessment
  return !!(
    a &&
    a.level === 3 &&
    (!a.auto || a.idle >= 6) &&
    !blocked(w) &&
    a.active >= a.period &&
    a.turns >= 6 &&
    !a.progress &&
    !w.hunt &&
    !w.lease
  )
}
export function assess(w, b, now) {
  check(
    b.life === w.id &&
      b.seq === w.seq &&
      (!w.hunt || (b.mode === 'cancel' && now < w.hunt.start)),
    'stale',
  )
  if (b.mode === 'manual') {
    check(
      !w.lease && !!w.name && b.confirmed === true && b.confirmName === w.name,
      'permissions',
    )
    w.beforeHuntDue = w.due
    beginHunt(w, now, true)
    return {
      type: 'owner_hunt',
      mode: 'manual',
      start: w.hunt.start,
      end: w.hunt.end,
    }
  }
  if (b.mode === 'cancel' && w.hunt?.manual) {
    w.due = w.beforeHuntDue
    delete w.beforeHuntDue
    delete w.hunt
    return { type: 'owner_hunt', mode: 'cancel' }
  }
  const note = str(b.note, 300)
  check(note.length >= 12, 'missing_text')
  let a = w.assessment
  const from = a?.windowStart ?? w.seq + 1
  if (b.mode === 'start') {
    check(
      !a &&
        b.ready === true &&
        w.ventures?.some((x) => x.approved) &&
        !blocked(w),
      'permissions',
    )
    check(
      Number.isInteger(b.hours) && b.hours >= 24 && b.hours <= 2160,
      'range',
    )
    a = w.assessment = {
      level: 0,
      turns: 0,
      active: 0,
      period: b.hours * 3600000,
      last: now,
      auto: false,
    }
  } else {
    check(a, 'invalid')
    if (b.mode === 'cancel') {
      check(w.hunt && now < w.hunt.start, 'permissions')
      delete w.hunt
      a.auto = false
      a.blocked = true
      a.last = now
      w.due = Math.max(w.restUntil || 0, now + 60000)
    } else if (b.mode === 'block' || b.mode === 'resume') {
      a.blocked = b.mode === 'block'
      a.last = now
    } else if (b.mode === 'progress') {
      Object.assign(a, {
        rewardDue: w.seq + 1,
        idle: 0,
        level: 0,
        active: 0,
        turns: 0,
        progress: false,
        last: now,
        auto: false,
      })
    } else if (b.mode === 'warn') {
      check(
        !blocked(w) &&
          a.level <= 3 &&
          a.turns >= 6 &&
          a.active >= a.period &&
          b.confirmed === true,
        'permissions',
      )
      a.level = Math.min(a.level + 1, 3)
      Object.assign(a, {
        idle: 0,
        active: 0,
        turns: 0,
        progress: false,
        last: now,
        auto: a.level === 3 && b.auto === true,
      })
    } else if (b.mode === 'release') {
      check(readiness(w) && b.confirmed === true, 'permissions')
      beginHunt(w, now)
    } else throw Error('invalid')
  }
  if (['start', 'warn', 'progress'].includes(b.mode)) a.windowStart = w.seq + 2
  a.note = note
  a.review = w.seq + 1
  return {
    type: 'assessment',
    assessment: structuredClone(a),
    mode: b.mode,
    from,
    through: w.seq,
  }
}
export function recordTurn(w, d, now) {
  const a = w.assessment
  if (!a) return
  if (!blocked(w)) {
    a.active += Math.max(
      0,
      Math.min(900000, now - Math.max(a.last, w.restUntil || 0)),
    )
    a.turns++
    if (['sleep', 'sit'].includes(d.kind))
      a.active = Math.max(
        0,
        a.active -
          Math.max(
            0,
            Math.min(900000, now - Math.max(a.last, w.restUntil || 0)),
          ),
      )
    // Only repeat submissions of the same empty review count as idle in the workstation.
    const empty =
      ['plan', 'reflect'].includes(d.kind) &&
      !d.intent &&
      !d.proposal &&
      !d.finding &&
      !d.gap &&
      !d.insight &&
      !d.pages?.length &&
      d.purpose
    const signature = empty
      ? d.kind + '|' + d.purpose.trim().toLowerCase()
      : null
    a.idle =
      d.kind === 'walk' || (signature && signature === a.emptyReview)
        ? (a.idle || 0) + 1
        : signature
          ? 1
          : 0
    a.emptyReview = signature
    if (['search', 'visit', 'research'].includes(d.kind) && d.articles?.length)
      a.progress = true
    if (
      d.proposal ||
      d.finding ||
      d.gap ||
      d.kind === 'request' ||
      d.kind === 'message' ||
      d.kind === 'letter' ||
      d.pages?.length ||
      works.includes(d.kind)
    )
      a.progress = true
  }
  a.last = now
}
export function beginHunt(w, now, manual = false) {
  w.hunt = {
    id: w.id,
    slot: w.slot,
    name: w.name,
    look: w.look,
    start: now + 45000,
    end: now + 64000,
    site: w.site,
    manual,
    review: manual ? undefined : w.assessment.review,
  }
  w.due = w.hunt.end
}
export function successor(w, now) {
  check(
    w.hunt && now >= w.hunt.end && !w.lease && w.hunt.id === w.id,
    'invalid',
  )
  const next = birth(now, w.budget.cap)
  const death = {
    ...w.hunt,
    at: now,
    level: 4,
    generation: w.generation || 0,
    decisions: w.count,
    legacyRef: w.seq + 1,
    balance: w.balance,
  }
  Object.assign(next, {
    slot: w.slot,
    site: 'lab',
    workTitles: w.workTitles,
    seq: w.seq,
    calls: w.calls,
    budget: w.budget,
    tools: w.tools,
    objects: w.objects,
    land: w.land,
    hosted: w.hosted,
    latestArt: w.latestArt,
    scars: [...(w.scars || []), death].slice(-12),
    generation: (w.generation || 0) + 1,
    origin: w.origin || { id: w.id, born: w.born },
  })
  return { next, death }
}
