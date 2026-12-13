// The commercial ledger has its own Durable Object identity. No resident snapshot contains client data.
import { check, str } from './tools.mjs'
const hash = async (v) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)),
    ),
    (x) => x.toString(16).padStart(2, '0'),
  ).join('')
const text = (x, n = 400) => {
  check(typeof x === 'string' && x.trim() && x.length <= n, 'text')
  return x.trim()
}
const money = (n) => {
  check(Number.isSafeInteger(n) && n > 0 && n <= 10000000, 'amount')
  return n
}
const day = 86400000
const compact = (r) => ({
  id: r.id,
  stage: r.stage,
  service: {
    id: r.service.id,
    name: r.service.name,
    founder: r.service.founder,
  },
  at: r.at,
  due: r.due,
  updated: r.updated,
  version: r.version,
})
export function portal(r) {
  const {
    id,
    service,
    stage,
    at,
    updated,
    due,
    quote,
    order,
    invoice,
    paid,
    refund,
    delivery,
    history,
    version,
    optOut,
    customer,
    requirements,
    terms,
  } = r
  return {
    id,
    service,
    stage,
    at,
    updated,
    due,
    quote,
    order,
    invoice,
    paid,
    refund,
    delivery,
    history,
    version,
    optOut,
    customer,
    requirements,
    terms,
  }
}
export async function desk(db, b, now = Date.now()) {
  const { role, op } = b,
    admin = role === 'owner',
    buyer = role === 'buyer',
    agent = role === 'agent'
  const s = (await db.get('directory')) || {
    services: [],
    cases: [],
    events: [],
    number: 0,
    totals: { received: 0, expenses: 0, refunds: 0, outstanding: 0 },
    seq: 0,
  }
  const cfg = (await db.get('company')) || {}
  const pub = {
    services: cfg.enabled
      ? s.services
          .filter((x) => x.live)
          .map(
            ({
              id,
              name,
              founder,
              description,
              target,
              price,
              deliverables,
              eta,
            }) => ({
              id,
              name,
              founder,
              description,
              target,
              price,
              deliverables,
              eta,
            }),
          )
      : [],
    events: s.events,
    ...(cfg.enabled
      ? {
          terms: cfg.terms,
          privacy: cfg.privacy,
          trader: cfg.trader,
          contact: cfg.contact,
        }
      : {}),
  }
  if (role === 'public' && op === 'board') return pub
  if (admin && op === 'dashboard') return { ...s, config: cfg }
  if (admin && op === 'journal')
    return [
      ...(
        await db.list({
          prefix: 'log:',
          reverse: true,
          limit: 50,
          ...(b.before
            ? { end: 'log:' + String(b.before).padStart(10, '0') }
            : {}),
        })
      ).values(),
    ]
  if (agent && op === 'queue') {
    const ticket = s.cases
      .filter((x) => x.job?.life === b.life && x.job.next <= now)
      .sort(
        (x, y) =>
          (x.due || Infinity) - (y.due || Infinity) || x.updated - y.updated,
      )[0]
    if (!ticket) return null
    const r = await db.get('case:' + ticket.id)
    if (!r?.job || r.job.life !== b.life) return null
    return {
      id: r.id,
      version: r.version,
      task: r.job.task,
      brief: r.job.brief,
      slot: r.service.slot,
    }
  }
  if (agent && op === 'signals') {
    const items = s.services.filter((x) => x.life === b.life)
    return items.map((x) => {
      const cases = s.cases.filter((c) => c.service.id === x.id)
      return {
        slot: x.slot,
        listing: x.live && cfg.enabled,
        receipts: x.receipts || {},
        waiting: cases.some((c) => ['Quoted', 'Invoiced'].includes(c.stage)),
        review: cases.some(
          (c) =>
            ['Enquiry', 'QA review', 'Ordered', 'Revision'].includes(c.stage) &&
            !c.job,
        ),
        jobs: cases.filter((c) => c.job).length,
      }
    })
  }
  let r,
    kind,
    privateData = {},
    result = {}
  const append = async () => {
    const event = { seq: ++s.seq, at: now, kind }
    const listing = s.services.find((x) => x.id === r?.service?.id)
    const milestone = {
      receipt: 'First verified receipt',
      prospect: 'Qualified prospects',
      deliver: 'Development',
    }[op]
    if (listing && milestone) {
      listing.receipts ??= {}
      listing.receipts[milestone] ??= now
      if (op === 'deliver') listing.receipts['Listing and sample'] ??= now
    }

    if (r) {
      r.updated = now
      r.version = (r.version || 0) + 1
      check(
        new TextEncoder().encode(JSON.stringify(r)).length < 96000,
        'capacity',
      )
      s.cases = [
        ...s.cases.filter((x) => x.id !== r.id),
        {
          ...compact(r),
          job: r.job ? { life: r.job.life, next: r.job.next } : undefined,
        },
      ]
      await db.put('case:' + r.id, r)
    }
    await db.put('log:' + String(s.seq).padStart(10, '0'), {
      ...event,
      role,
      caseId: r?.id,
      serviceId: r?.service?.id || b.serviceId,
      ...privateData,
    })
    if (
      ![
        'Configuration saved',
        'Prospect qualified',
        'Opt-out recorded',
        'Private assignment',
        'Assignment held',
        'Access rotated',
      ].includes(kind)
    )
      s.events = [event, ...s.events].slice(0, 40)
    check(
      new TextEncoder().encode(JSON.stringify(s)).length < 120000,
      'capacity',
    )
    await db.put('directory', s)
    return { ...result, ok: true }
  }
  if (admin && op === 'config') {
    const c = {}
    for (const k of [
      'legal',
      'trader',
      'address',
      'holder',
      'contact',
      'sort',
      'account',
      'vat',
      'terms',
      'privacy',
      'retention',
    ])
      c[k] = text(b[k], ['terms', 'privacy'].includes(k) ? 6000 : 400)
    c.days = Number(b.days)
    c.enabled = b.enabled === true
    check(
      /^\d{6}$/.test(c.sort) &&
        /^\d{8}$/.test(c.account) &&
        Number.isInteger(c.days) &&
        c.days >= 1 &&
        c.days <= 90,
      'bank',
    )
    check(
      !c.enabled ||
        (b.reviewed === true &&
          c.vat === 'Not registered' &&
          c.terms.length >= 80 &&
          c.privacy.length >= 80),
      'review',
    )
    await db.put('company', c)
    kind = 'Configuration saved'
    return append()
  }
  if (admin && op === 'listing') {
    const p = b.plan
    check(
      p?.approved && p.revision === b.revision && b.confirmed && cfg.enabled,
      'approval',
    )
    const id = b.life + '-' + p.slot
    const service = {
      id,
      life: b.life,
      slot: p.slot,
      founder: b.founder,
      name: p.product,
      target: p.customers,
      price: p.pricing,
      description: text(b.description, 500),
      deliverables: text(b.deliverables),
      eta: text(b.eta, 80),
      receipts: s.services.find((x) => x.id === id)?.receipts || {},
      live: true,
      scope: p.scope || [],
    }
    s.services = [...s.services.filter((x) => x.id !== id), service]
    check(
      new TextEncoder().encode(JSON.stringify(s)).length < 100000 &&
        s.services.length <= 24,
      'capacity',
    )
    kind = 'Service published'
    privateData = { service }
    return append()
  }
  if (admin && op === 'close') {
    const service = s.services.find((x) => x.id === b.serviceId)
    check(service, 'missing')
    service.live = false
    kind = 'Intake closed'
    return append()
  }
  if (admin && op === 'expense') {
    check(b.confirmed === true, 'review')
    const amount = money(b.amount),
      reference = text(b.reference, 120).toLowerCase()
    check(!(await db.get('txn:' + reference)), 'duplicate')
    await db.put('txn:' + reference, now)
    s.totals.expenses += amount
    kind = 'Expense recorded'
    privateData = { reference, amount }
    return append()
  }
  if ((role === 'public' && op === 'enquire') || (admin && op === 'prospect')) {
    const service = s.services.find((x) => x.live && x.id === b.serviceId)
    check(
      cfg.enabled && service && s.cases.length < 60 && b.accept === true,
      'closed',
    )
    const email = text(b.email, 160).toLowerCase(),
      company = text(b.company, 120)
    check(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email), 'email')
    const finger = await hash(email)
    if (admin) {
      const domain = new URL(text(b.source, 250))
      check(
        domain.protocol === 'https:' &&
          domain.hostname.replace(/^www\./, '') === email.split('@')[1] &&
          b.verified === true &&
          !(await db.get('suppress:' + finger)),
        'eligibility',
      )
      const k = 'company:' + domain.hostname.replace(/^www\./, '')
      check(
        !(await db.get(k)) && !(await db.get('contact:' + finger)),
        'duplicate',
      )
      await db.put(k, now)
      privateData = { source: b.source, basis: text(b.basis) }
    } else {
      const k = 'rate:' + Math.floor(now / day)
      const count = (await db.get(k)) || 0
      check(
        count < 10 && !(await db.get('lead:' + service.id + finger)),
        'duplicate',
      )
      await db.put(k, count + 1)
      await db.put('lead:' + service.id + finger, now)
    }
    await db.put('contact:' + finger, now)
    check(
      !/^(synthetic|test|demo)\b/i.test(company) &&
        !/[.](test|invalid|example)$/i.test(email),
      'test',
    )
    const id = crypto.randomUUID(),
      token = crypto.randomUUID() + crypto.randomUUID()
    r = {
      id,
      customer: { email, company, address: text(b.address, 400) },
      service,
      terms: cfg.terms,
      requirements: text(b.requirements, 2500),
      at: now,
      history: [],
      paid: 0,
      refund: 0,
      stage: admin ? 'Prospect' : 'Enquiry',
      key: await hash(token),
      optOut: !!(await db.get('suppress:' + finger)),
    }
    result = { id, ...(!admin ? { token } : {}) }
    kind = admin ? 'Prospect qualified' : 'Enquiry received'
    return append()
  }
  check(admin || buyer || agent, 'access')
  r = await db.get('case:' + text(b.id, 40))
  check(r && (!buyer || r.key === (await hash(text(b.token, 80)))), 'access')
  if (op === 'open' && !agent) {
    if (!admin) return portal(r)
    const { key, ...out } = r
    return out
  }
  check(b.version === r.version, 'stale')
  if (admin && op === 'rotate') {
    check(b.confirmed === true, 'review')
    const token = crypto.randomUUID() + crypto.randomUUID()
    r.key = await hash(token)
    result = { token }
    kind = 'Access rotated'
  } else if (op === 'optOut' && !agent) {
    r.optOut = true
    await db.put('suppress:' + (await hash(r.customer.email)), now)
    kind = 'Opt-out recorded'
  } else if (op === 'message' && !agent) {
    check(r.history.length < 30, 'capacity')
    if (admin) delete r.suggestion
    r.history.push({
      at: now,
      from: buyer ? 'Customer' : 'MyMainframe',
      text: text(b.text, 1200),
    })
    kind = buyer ? 'Customer message received' : 'Portal reply sent'
  } else if (buyer && op === 'upload') {
    const file = { name: text(b.name, 90), body: text(b.text, 12000) }
    check(
      /\.(txt|md|csv)$/i.test(file.name) && !file.body.includes('\0'),
      'file',
    )
    await db.put('file:' + r.id + ':' + r.version, file)
    r.upload = file
    kind = 'Requirements uploaded'
  } else if (admin && op === 'quote') {
    check(!r.order && cfg.enabled && b.confirmed === true, 'stage')
    r.quote = {
      amount: money(b.amount),
      scope: text(b.text, 1200),
      at: now,
      days: Number(b.days),
    }
    check(
      Number.isInteger(r.quote.days) && r.quote.days > 0 && r.quote.days <= 365,
      'days',
    )
    r.stage = 'Quoted'
    kind = 'Quote issued'
    privateData = { quote: r.quote }
  } else if (buyer && op === 'accept') {
    check(r.stage === 'Quoted' && b.accept === true && cfg.enabled, 'stage')
    r.order = { ...r.quote, accepted: now }
    r.stage = 'Ordered'
    r.due = now + r.order.days * day
    kind = 'Order accepted'
  } else if (admin && op === 'assign') {
    check(
      !r.job &&
        ['reply', 'production'].includes(b.task) &&
        r.service.life === b.life &&
        r.service.slot === b.slot &&
        r.service.scope.includes(b.task) &&
        b.confirmed === true,
      'permissions',
    )
    check(b.task !== 'production' || (r.order && !r.invoice), 'stage')
    const brief = text(b.brief, 900)
    check(!/@|https?:|\d{6}|password|bearer/i.test(brief), 'privacy')
    r.job = { life: b.life, task: b.task, brief, next: now, tries: 0 }
    kind = 'Private assignment'
  } else if (agent && op === 'result') {
    check(r.job?.life === b.life, 'permissions')
    if (!b.text) {
      r.job.next = now + 900000
      if (++r.job.tries >= 3) delete r.job
      kind = 'Assignment held'
    } else {
      const output = text(b.text, 5000)
      if (r.job.task === 'reply') {
        r.suggestion = output
        kind = 'Support draft saved'
      } else {
        r.draft = output
        kind = 'Production draft saved'
        r.stage = 'QA review'
      }
      delete r.job
    }
  } else if (admin && op === 'draft') {
    check(r.order && !r.invoice, 'stage')
    r.draft = text(b.text, 16000)
    r.stage = 'QA review'
    kind = 'Production draft saved'
  } else if (admin && op === 'deliver') {
    check(r.draft && r.stage === 'QA review' && b.confirmed === true, 'qa')
    const qa = text(b.qa, 600)
    check(qa.length >= 12, 'qa')
    r.delivery = { body: r.draft, at: now, version: r.version }
    await db.put('delivery:' + r.id + ':' + r.version, r.delivery)
    r.stage = 'Delivered'
    kind = 'Delivery released'
    privateData = { qa }
  } else if (buyer && op === 'revision') {
    check(r.stage === 'Delivered' && !r.invoice, 'stage')
    r.stage = 'Revision'
    r.history.push({ from: 'Customer', text: text(b.text), at: now })
    kind = 'Revision requested'
  } else if (admin && op === 'invoice') {
    check(
      !r.invoice &&
        r.stage === 'Delivered' &&
        cfg.enabled &&
        cfg.vat === 'Not registered' &&
        b.confirmed === true,
      'stage',
    )
    const { terms, privacy, retention, enabled, ...seller } = cfg
    r.invoice = {
      ref: 'MM-' + String(++s.number).padStart(6, '0'),
      seller,
      at: now,
      due: now + cfg.days * day,
      supplied: r.delivery.at,
      amount: r.order.amount,
      scope: r.order.scope,
    }
    s.totals.outstanding += r.invoice.amount
    r.stage = 'Invoiced'
    kind = 'Invoice issued'
    privateData = { invoice: r.invoice.ref, amount: r.invoice.amount }
  } else if (admin && ['receipt', 'refund'].includes(op)) {
    const reference = text(b.reference, 120).toLowerCase(),
      amount = money(b.amount)
    check(
      b.confirmed === true &&
        r.invoice &&
        reference.length >= 6 &&
        !(await db.get('txn:' + reference)),
      'duplicate',
    )
    if (op === 'receipt') {
      check(r.paid + amount <= r.invoice.amount, 'amount')
      r.paid += amount
      s.totals.received += amount
      s.totals.outstanding -= amount
      if (r.paid === r.invoice.amount) r.stage = 'Paid'
      kind = 'Bank receipt confirmed by owner'
    } else {
      check(r.refund + amount <= r.paid, 'amount')
      r.refund += amount
      s.totals.refunds += amount
      kind = 'Refund confirmed by owner'
    }
    privateData = { reference, amount }
    await db.put('txn:' + reference, now)
  } else throw Error('permissions')
  if (
    r.job &&
    !agent &&
    ['draft', 'deliver', 'invoice', 'revision'].includes(op)
  )
    delete r.job
  return append()
}
