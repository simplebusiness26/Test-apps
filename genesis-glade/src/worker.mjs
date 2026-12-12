import { birth, migrate, publicView, propose, enact, schema } from './state.mjs'
import {
  model,
  day,
  reset,
  prompt,
  pacing,
  decode,
  limit,
  key,
  meter,
  fault,
  perform,
  bytes,
} from './brain.mjs'
import { check, research, calculate, actions } from './tools.mjs'
import { modules } from './places.mjs'
import { web } from './web.mjs'
const headers = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
}
const json = (v, status = 200) => Response.json(v, { headers, status })
const reject = (status = 404) =>
  json({ error: status === 405 ? 'Read only' : 'Unavailable' }, status)
const hex = async (v) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)),
    ),
    (x) => x.toString(16).padStart(2, '0'),
  ).join('')
const permit = async (req, expected) => {
  const k = req.headers.get('authorization') || ''
  return (
    /^Bearer [0-9a-f]{64}$/.test(k) &&
    expected &&
    (await hex(k.slice(7))) === expected
  )
}
const cap = (env) => Math.min(5000, Math.max(0, Number(env.SHARE) || 0), env.SHARE_DAY === new Date().toISOString().slice(0,10) ? Math.max(0, Number(env.SHARE_TODAY) || 0) : 5000)
const stub = (ns, name) => ns.get(ns.idFromName(name))
const archive = (env, path, init) =>
  stub(env.SAFE, 'glade-safekeeping-v1').fetch('https://internal/' + path, init)
const display = (w, now) => json(publicView(w, now))
const since = (t) => Math.max(0, Number(t) || 0)
async function save(tx, w, row) {
  check(!(await tx.get(key(w.seq + 1))), 'sequence_conflict')
  w.seq++
  const record = { id: w.seq, life: w.id, ...row }
  check(
    bytes(JSON.stringify(w)) < 96000 && bytes(JSON.stringify(record)) < 65000,
    'capacity',
  )
  await tx.put({ life: w, [key(w.seq)]: record })
  if (!w.paused) await tx.setAlarm(w.due)
  else await tx.deleteAlarm()
}
// Append-only second namespace. No public route to the replica. Older snapshots
// cannot replace newer ones and decommissioning cannot erase any records.
export class Vault {
  constructor(ctx) {
    this.db = ctx.storage
  }
  async fetch(req) {
    const path = new URL(req.url).pathname
    if (path === '/push' && req.method === 'POST') {
      const pack = await req.json(),
        { w, row } = pack
      return this.db.transaction(async (tx) => {
        const last = await tx.get('latest')
        check(
          w.id === row.life &&
            w.seq === row.id &&
            (!last || (w.id === last.id && w.born === last.born)),
          'identity',
        )
        if ((last?.seq || 0) >= w.seq) return json({ seq: last.seq })
        check((last?.seq || 0) + 1 === w.seq, 'gap')
        await tx.put({ latest: w, [key(row.id)]: row })
        if (
          row.type === 'checkpoint' ||
          row.type === 'birth' ||
          row.type === 'migration' ||
          row.id % 100 === 0
        )
          await tx.put('checkpoint:' + row.id, w)
        return json({ seq: w.seq })
      })
    }
    if (path === '/head') return json((await this.db.get('latest')) ?? null)
    if (/^\/event\/\d+$/.test(path))
      return json((await this.db.get(key(Number(path.split('/')[2])))) ?? null)
    return reject()
  }
}
export class Inhabitant {
  constructor(ctx, env) {
    this.ctx = ctx
    this.db = ctx.storage
    this.env = env
  }
  async sync() {
    const db = this.db
    for (let i = 0; i < 6; i++) {
      const w = await db.get('life'),
        cursor = (await db.get('copied')) || 0
      if (!w || w.seq <= cursor) return cursor
      const row = await db.get(key(cursor + 1)),
        state =
          cursor + 1 === w.seq ? w : await db.get('outbox:' + (cursor + 1))
      if (!row || !state) throw Error('missing_checkpoint')
      const res = await archive(this.env, 'push', {
        method: 'POST',
        body: JSON.stringify({ row, w: state }),
      })
      if (!res.ok) throw Error('replica')
      const { seq } = await res.json()
      check(seq >= cursor + 1, 'backup')
      await db.transaction(async (tx) => {
        if (((await tx.get('copied')) || 0) === cursor) {
          await tx.put('copied', cursor + 1)
          await tx.delete('outbox:' + (cursor + 1))
        }
      })
    }
    return (await db.get('copied')) || 0
  }
  async commit(tx, w, row) {
    const cursor = (await tx.get('copied')) || 0
    if (w.seq > cursor) {
      const prev = await tx.get('life')
      check(prev?.seq === w.seq, 'continuity')
      await tx.put('outbox:' + w.seq, prev)
    }
    if (row.type === 'checkpoint' || row.type === 'migration')
      await tx.put('checkpoint:' + (w.seq + 1), await tx.get('life'))
    await save(tx, w, row)
  }
  async fetch(req) {
    const url = new URL(req.url),
      p = url.pathname,
      now = Date.now(),
      db = this.db
    if (p === '/commission') {
      if (
        (await db.get('life')) ||
        (await (await archive(this.env, 'head')).json())
      )
        return reject(409)
      await db.transaction(async (tx) => {
        check(!(await tx.get('life')) && !(await tx.get('birthmark')), 'exists')
        const w = birth(now, cap(this.env))
        await tx.put('birthmark', { id: w.id, born: now })
        await this.commit(tx, w, { type: 'birth', at: now })
      })
      await this.sync()
      return json({ started: true })
    }
    const old = await db.get('life')
    if (!old) return reject(503)
    const w = migrate(old)
    if (p === '/api/world') return display(w, now)
    if (p === '/api/history') {
      let before = Number(url.searchParams.get('before')) || w.seq + 1
      if (!Number.isSafeInteger(before) || before < 1) return reject(400)
      const rows = Array.from(
        (
          await db.list({
            prefix: 'event:',
            end: key(Math.min(w.seq + 1, before)),
            reverse: true,
            limit: 25,
          })
        ).values(),
      )
      return json({
        entries: rows.map((r) => r.public).filter(Boolean),
        before: rows.length === 25 ? rows.at(-1).id : null,
      })
    }
    if (p === '/owner') {
      const b = await req.json()
      if (b.op === 'diagnostics') {
        const test = calculate('let a=2^5; assert a==32; print a')
        let source
        try {
          const pages = await research('Geometry')
          source = pages.map((x) => ({
            title: x.title,
            characters: x.excerpt.length,
            url: x.url,
          }))
        } catch (e) {
          source = { error: fault(e) }
        }
        return json({ test, source })
      }
      if (b.op === 'works') {
        const before = Math.min(w.seq + 1, Number(b.before) || w.seq + 1)
        check(Number.isSafeInteger(before) && before >= 1, 'range')
        const rows = Array.from(
          (
            await db.list({
              prefix: 'event:',
              end: key(before),
              reverse: true,
              limit: 24,
            })
          ).values(),
        )
        const creations = rows.flatMap(({ id, at, decision: d }) =>
          [d, ...(d?.pages || [])]
            .filter(
              (x) =>
                x &&
                [
                  'art',
                  'music',
                  'write',
                  'invention',
                  'code',
                  'model',
                ].includes(x.kind),
            )
            .map(({ kind, content, title, share, done, project }) => ({
              id,
              at,
              kind,
              work: { title, content, done, project, share },
            })),
        )
        return json({
          creations,
          before: rows.length === 24 ? rows.at(-1).id : null,
        })
      }
      if (b.op === 'status')
        return json({
          world: publicView(w, now),
          modules,
          firsts: w.firsts || {},
          tools: w.tools,
          requests: w.requests,
          replica: await db.get('copied'),
          alarm: await db.getAlarm(),
          version: this.env.REV,
        })
      if (b.op === 'backup') {
        const end = Math.min(w.seq, Number(b.end) || w.seq)
        const offset = Number(b.offset) || 0
        check(
          Number.isSafeInteger(offset) &&
            offset >= 0 &&
            Number.isSafeInteger(end) &&
            offset <= end,
          'range',
        )
        const events = Array.from(
          (
            await db.list({
              prefix: 'event:',
              startAfter: key(offset),
              end: key(end + 1),
              limit: 24,
            })
          ).values(),
        )
        return json({
          life: w.id,
          end,
          events,
          state: offset === 0 && end === w.seq ? w : undefined,
          next: events.at(-1)?.id < end ? events.at(-1).id : null,
        })
      }
      if (b.op === 'verify') {
        await this.sync()
        const other = await (await archive(this.env, 'head')).json()
        const mark = await db.get('birthmark'),
          last = await db.get(key(w.seq))
        return json({
          ok:
            mark?.id === w.id &&
            mark.born === w.born &&
            last?.life === w.id &&
            other?.id === w.id &&
            other.born === w.born &&
            other.seq === w.seq &&
            other.memory === w.memory,
          id: w.id,
          born: w.born,
          seq: w.seq,
          replica: other?.seq,
        })
      }
      if (w.lease) return reject(409)
      try {
        const event = await db.transaction(async (tx) => {
          const current = await tx.get('life')
          check(!current.lease && w.seq === current.seq, 'busy')
          const v = migrate(current)
          let row
          if (b.op === 'repairNotebook') {
            const prior = await tx.get(key(v.seq))
            check(
              prior?.decision?.pageError &&
                v.activity?.id === v.seq &&
                v.seq === b.id &&
                !v.paused &&
                !v.issue &&
                v.activity.kind !== 'sleep' &&
                v.tools.includes('notebook') &&
                v.restUntil <= now &&
                v.repairDay !== day(now) &&
                v.budget.used + 100 < v.budget.cap,
              'invalid',
            )
            v.repairDay = day(now)
            v.repairNotice = true
            v.due = Math.min(v.due, now + 12000)
            row = { type: 'notebook_repaired', previous: v.seq }
          } else row = propose(v, b)
          // An installation can notify the inhabitant once per UTC day. No direct
          // inference, no interrupting a chosen pause and no bypass of budget checks.
          if (row.module && ['installed', 'resolved'].includes(row.type)) {
            v.newEquipment = row.module
            const last = v.activity && (await tx.get(key(v.activity.id)))
            const restUntil =
              v.restUntil ??
              (v.activity?.start || 0) +
                Math.max(
                  v.activity?.travel || 0,
                  (last?.decision?.minutes || 0) * 60000,
                )
            if (
              !v.paused &&
              !v.issue &&
              v.activity?.kind !== 'sleep' &&
              v.notified !== day(now) &&
              restUntil <= now &&
              v.budget.used + 100 < v.budget.cap
            ) {
              v.notified = day(now)
              v.due = Math.min(v.due, now + 12000)
            }
          }
          if (!v.paused) v.due = Math.max(now + 1500, v.due)
          await this.commit(tx, v, {
            at: now,
            ...row,
            public: row.module
              ? {
                  id: v.seq + 1,
                  at: now,
                  kind: row.type === 'disabled' ? 'disabled' : 'expansion',
                  module: row.module,
                }
              : null,
          })
          return row
        })
        await this.sync()
        return json(event)
      } catch {
        return reject(409)
      }
    }
    return reject()
  }
  async alarm() {
    const db = this.db,
      now = Date.now(),
      env = this.env
    const job = await db.transaction(async (tx) => {
      const stored = await tx.get('life')
      if (!stored || stored.paused) return
      const w = migrate(stored)
      if (stored.schema !== schema) {
        w.due = now + 3000
        await this.commit(tx, w, {
          type: 'migration',
          from: stored.schema,
          to: schema,
          at: now,
        })
        return
      }
      async function later(time, issue) {
        w.due = time
        if (issue) w.issue = issue
        await tx.put('life', w)
        await tx.setAlarm(time)
      }
      if (w.lease?.until > now) return later(w.lease.until)
      if (w.due > now + 1000) return later(w.due)
      if (w.lease) {
        w.lease = null
        w.issue = 'interrupted'
      }
      if (env.ENABLED !== '1' || !env.AI) return later(now + 900000, 'disabled')
      if (w.budget.day !== day(now))
        w.budget = { day: day(now), cap: cap(env), used: 0, avg: w.budget.avg }
      w.budget.cap = cap(env)
      const { messages, hold } = prompt(w, now)
      if (w.budget.used + hold > w.budget.cap || reset(now) - now < 105000)
        return later(reset(now), 'daily_reserve')
      w.calls++
      w.budget.used += hold
      w.lease = { id: w.calls, until: now + 100000 }
      w.due = w.lease.until
      await tx.put('life', w)
      await tx.setAlarm(w.due)
      return { messages, w, hold }
    })
    if (!job) {
      await this.sync()
      return
    }
    let usage,
      decision,
      issue,
      stage = 'inference',
      attempted = null
    try {
      const body = await env.AI.run(model, {
        messages: job.messages,
        max_tokens: limit,
        temperature: 0.82,
        chat_template_kwargs: { enable_thinking: false },
      })
      usage = body?.usage
      stage = 'decode'
      const decoded = decode(body)
      stage = 'tool'
      if (actions.includes(decoded.action)) attempted = decoded.action
      decision = await perform(decoded, job.w, db)
    } catch (e) {
      issue = fault(e)
    }
    const at = Date.now(),
      cost = meter(usage, job.hold)
    const memoryIn = job.w.memory ? await hex(job.w.id + job.w.memory) : null
    const memoryOut = decision ? await hex(job.w.id + decision.memory) : null
    await db.transaction(async (tx) => {
      let w = await tx.get('life')
      if (w?.lease?.id !== job.w.calls) return
      w.lease = null
      delete w.repairNotice
      const b = w.budget
      b.used = Math.ceil((b.used - job.hold + cost.neurons) * 1000) / 1000
      if (cost.source === 'tokens') b.avg = b.avg * 0.72 + cost.neurons * 0.28
      let published,
        err = issue
      if (decision) {
        const next = structuredClone(w)
        try {
          published = enact(next, decision, at)
          w = next
        } catch (e) {
          err = fault(e)
        }
      }
      const audit = {
        id: w.seq + 1,
        at,
        trigger: 'alarm',
        model,
        call: w.calls,
        cost,
        memoryIn: memoryIn?.slice(0, 20) || null,
      }
      if (published) {
        audit.kind = published.kind
        audit.memoryOut = memoryOut.slice(0, 20)
        w.due = Math.max(
          pacing(w, at, job.hold),
          at + decision.minutes * 60000,
          at + published.travel + 1000,
        )
      } else {
        w.errors++
        w.issue = err
        audit.error = err
        audit.stage = stage
        if (attempted) audit.attempted = attempted
        w.due =
          err === 'quota' || b.used + job.hold > b.cap
            ? reset(at)
            : at +
              Math.min(
                1800000,
                30000 * 2 ** Math.min(w.errors, 6),
                w.calls < 10 ? 90000 : 1800000,
              )
      }
      w.audit = [...w.audit.slice(-11), audit]
      await this.commit(tx, w, {
        type: published ? 'decision' : 'failure',
        at,
        decision: published ? decision : null,
        audit,
        public: published ?? null,
      })
    })
    await this.sync()
  }
}
export default {
  async fetch(req, env) {
    const u = new URL(req.url),
      p = u.pathname
    if (p === '/internal/commission' || p === '/api/creator') {
      const setup = p === '/internal/commission'
      if (
        req.method !== 'POST' ||
        (setup && !(Date.now() < Number(env.BOOT_UNTIL))) ||
        !(await permit(req, setup ? env.BOOT_HASH : env.OWNER_HASH))
      )
        return reject()
      if (req.headers.has('origin') && req.headers.get('origin') !== u.origin)
        return reject(403)
      if (Number(req.headers.get('content-length')) > 4096) return reject(413)
      const body = await req.text()
      if (body.length > 4096) return reject(413)
      try {
        return await stub(env.LIFE, 'glade-original-1').fetch(
          'https://internal/' + (setup ? 'commission' : 'owner'),
          { method: 'POST', body },
        )
      } catch {
        return reject(400)
      }
    }
    if (!['GET', 'HEAD'].includes(req.method)) return reject(405)
    if (p === '/health')
      return json({
        experiment: 'genesis-glade',
        revision: env.REV,
        schema,
        model,
        enabled: env.ENABLED === '1',
        share: cap(env),
      })
    if (['/api/world', '/api/history'].includes(p)) {
      const canonical = new URL(u.origin + p)
      if (p === '/api/history' && u.searchParams.has('before')) {
        const n = u.searchParams.get('before')
        if (!/^\d{1,10}$/.test(n)) return reject(400)
        canonical.searchParams.set('before', n)
      }
      const edge = globalThis.caches?.default
      const cached = await edge?.match(canonical.toString())
      if (cached) return cached
      const reply = await stub(env.LIFE, 'glade-original-1').fetch(
        canonical.toString(),
      )
      if (!reply.ok) return reply
      const out = new Response(reply.body, {
        headers: {
          ...headers,
          'Content-Type': 'application/json',
          'Cache-Control': 'public, max-age=3, s-maxage=12',
        },
      })
      if (edge)
        try {
          await edge.put(canonical.toString(), out.clone())
        } catch {}
      return out
    }
    const page = web(p)
    if (page)
      return new Response(req.method === 'HEAD' ? null : page[0], {
        headers: {
          ...headers,
          'Content-Type': page[1],
          'Cache-Control': page[2] || 'no-cache',
          'Content-Security-Policy':
            "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; connect-src 'self'; font-src 'self' data:; media-src blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
        },
      })
    return reject()
  },
}
