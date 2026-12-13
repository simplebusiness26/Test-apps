import { check } from './tools.mjs'
import { day } from './brain.mjs'
// Global serial point. Unknown outcomes retain their full reservation until UTC reset.
export function ledger(old, b, now) {
  const today = day(now)
  check(b.day === today, 'expired')
  const s =
    old?.day === today
      ? old
      : { day: today, used: [0, 0], external: 0, pending: {}, total: 0 }
  const i = b.slot - 1
  check(i === 0 || i === 1, 'invalid')
  s.external = Math.max(s.external, b.external || 0)
  if (b.seed)
    for (let k = 0; k < 2; k++) s.used[k] = Math.max(s.used[k], b.seed[k])
  const id = i + '-' + b.call
  if (b.op === 'probe') {
    // One fixed diagnostic per account day. Retain the upper bound even on timeout.
    if (
      !b.seed ||
      s.probeAt ||
      Object.keys(s.pending).length ||
      s.external + s.used[0] + s.used[1] + 20 > 10000 ||
      Date.parse(today + 'T23:57:00Z') <= now
    )
      return { allowed: false, s }
    s.probeAt = now
    s.external += 20
  }
  if (b.op === 'recheck') {
    check(
      b.seed && b.revision && Number.isFinite(b.external) && b.external >= 0,
      'permissions',
    )
    if (
      s.external === 10000 &&
      s.rechecked !== b.revision &&
      !Object.keys(s.pending).length
    ) {
      s.rechecked = b.revision
      s.external = b.external
    }
    if (s.external + s.used[0] + s.used[1] >= 9000) return { allowed: false, s }
  }
  if (b.op === 'reserve') {
    if (s.providerUntil > now) return { allowed: false, s }
    check(Number.isFinite(b.hold) && b.hold > 0 && !s.pending[id], 'duplicate')
    for (const [key, p] of Object.entries(s.pending))
      if (p.i === i && p.call < b.call) {
        s.used[i] += p.hold
        delete s.pending[key]
      }
    s.used[i] = Math.max(s.used[i], b.prior)
    const outstanding = Object.values(s.pending).reduce((n, o) => n + o.hold, 0)
    if (
      s.used[i] + b.hold > 5000.00001 ||
      s.used[0] + s.used[1] + s.external + outstanding + b.hold > 10000
    )
      return { allowed: false, s }
    s.pending[id] = { i, hold: b.hold, call: b.call }
  } else if (b.op === 'settle') {
    check(s.pending[id] && b.cost >= 0 && Number.isFinite(b.cost), 'missing')
    delete s.pending[id]
    s.used[i] += b.cost
    if (b.quota) {
      s.strikes = Math.min(4, (s.strikes || 0) + 1)
      s.providerUntil = now + 3600000 * 2 ** (s.strikes - 1)
    } else if (s.providerUntil <= now) {
      s.providerUntil = 0
      s.strikes = 0
    }
  }
  s.total =
    s.used[0] +
    s.used[1] +
    s.external +
    Object.values(s.pending).reduce((n, o) => n + o.hold, 0)
  return { allowed: true, s }
}
