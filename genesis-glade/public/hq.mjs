import { documentBytes } from './documents.mjs'
const main = document.querySelector('main'),
  path = location.pathname
let key = '',
  token = '',
  id = '',
  founders = [],
  directory
const esc = (x) =>
  String(x ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  )
const date = (n) =>
  new Date(n).toLocaleString('en-GB', {
    timeZone: 'Europe/London',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
const explain = (code) =>
  ({
    topic_only: 'Missing research link or topic',
    missing_link: 'Research link unavailable',
    daily_reserve: 'Daily allocation reserved',
    quota: 'Provider quota hold',
    permissions: 'Permission check failed',
    business_offer: 'Proposal needs correction',
    buyer_purpose: 'Missing customer objective',
  })[code] || code
const money = (n) => '£' + (n / 100).toFixed(2)
const btn = (text, href, soft = false) =>
  `<a class="btn ${soft ? 'soft' : ''}" href="${href}">${text}</a>`
const title = (x) =>
  `<section><small>MyMainframe / ${key ? 'Private' : 'Headquarters'}</small><h2>${esc(x)}</h2></section>`
function render(html) {
  main.innerHTML = html
  scrollTo(0, 0)
}
function save(name, data, type = 'text/plain') {
  const a = document.createElement('a')
  a.download = name
  a.href = URL.createObjectURL(new Blob([data], { type }))
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
async function api(op, b = {}, url = '/api/desk') {
  const res = await fetch(url, {
    method: 'POST',
    redirect: 'error',
    headers: {
      'Content-Type': 'application/json',
      ...(key ? { Authorization: 'Bearer ' + key } : {}),
    },
    body: JSON.stringify({
      op,
      ...b,
      ...(token ? { role: 'buyer', token } : {}),
    }),
  })
  if (!res.ok)
    throw Error(
      res.status === 409
        ? 'Unable to apply this change. Check access, permissions, limits and required fields. Refresh before retrying.'
        : 'Unable to open this record. Check your access and connection.',
    )
  return res.json()
}
function chip() {
  const traces = Array.from(
    { length: 12 },
    (_, i) =>
      `<path d="M ${-110 + 20 * i} 12 v${50 + (i % 4) * 12} l${(i - 6) * 13} 65v45"/><circle cx="${-110 + 20 * i + (i - 6) * 13}" cy="${172 + (i % 4) * 12}" r="3"/>`,
  ).join('')
  const layer = (y, n) =>
    `<g transform="translate(260 ${y})"><path fill="url(#side)" stroke="#466585" d="M-154 0v21L0 103l154-82V0L0 80Z"/><path d="M-150 14L0 94l150-80" stroke="#259bff" stroke-width="4" fill="none" filter="url(#glow)"/><path d="M-150 14L0 94l150-80" stroke="#80dfff" stroke-width="1.4" fill="none"/><g transform="scale(1 .53) rotate(45)"><rect x="-109" y="-109" width="218" height="218" rx="9" fill="url(#plate)" stroke="#8eb1ce" stroke-width="2"/><rect x="-94" y="-94" width="188" height="188" rx="7" fill="#0b182b" stroke="#41678a" stroke-width="1.5"/><rect x="-81" y="-81" width="162" height="162" fill="url(#grid)"/>${n ? '<rect x="-62" y="-62" width="124" height="124" rx="9" fill="#0955bd" stroke="#52bcff" stroke-width="3"/><path stroke="white" stroke-width="11" fill="none" d="M-36 32V-31L0 10 36-31V32"/>' : ''}</g></g>`
  return `<svg aria-hidden="true" viewBox="0 0 520 428"><defs><linearGradient id="plate" x2="1" y2="1"><stop stop-color="#88a9c8"/><stop offset=".52" stop-color="#203854"/><stop offset="1" stop-color="#6088af"/></linearGradient><linearGradient id="side"><stop stop-color="#21334c"/><stop offset=".5" stop-color="#081522"/><stop offset=".5" stop-color="#24456d"/><stop offset="1" stop-color="#101d36"/></linearGradient><radialGradient id="halo"><stop stop-color="#0759de" stop-opacity=".57"/><stop offset="1" stop-color="#0759de" stop-opacity="0"/></radialGradient><filter id="glow"><feGaussianBlur stdDeviation="6"/></filter><pattern id="grid" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M0 16V0H16" stroke="#1e79c8" stroke-width="1" fill="none"/></pattern></defs><ellipse cx="260" cy="226" rx="280" ry="205" fill="url(#halo)"/><g transform="translate(260 233) scale(1 .53) rotate(45)" fill="none" stroke="#1f68af" stroke-width="1.3">${[0, 90, 180, 270].map((n) => '<g transform="rotate(' + n + ')">' + traces + '</g>').join('')}</g>${layer(261)}${layer(196)}${layer(131, true)}</svg>`
}
const field = (name, label, type = 'text', value = '') =>
  `<label>${type === 'checkbox' ? '' : label}${type === 'textarea' ? '<textarea required name="' + name + '">' + esc(value) + '</textarea>' : '<input name="' + name + '" type="' + type + '" ' + (type === 'checkbox' ? '' : type === 'file' ? 'accept=".txt,.csv,.md" required' : 'required value="' + esc(value) + '"') + '>'}${type === 'checkbox' ? label : ''}</label>`
const ack = (label = 'I checked and authorise this action') =>
  field('confirmed', label, 'checkbox')
const form = (op, label, fields = '', data = '') =>
  `<form data-op="${op}" ${data}>${fields}<button>${label}</button></form>`
const details = (label, body) =>
  `<details><summary>${esc(label)}</summary>${body}</details>`
const contact = () =>
  field('company', 'Customer or company') +
  field('email', 'Contact email', 'email') +
  field('address', 'Billing address') +
  field(
    'requirements',
    'Requirements and deadline. Exclude secrets and personal files.',
    'textarea',
  )
function log(rows) {
  return (
    rows
      .map(
        (x) =>
          `<div class="entry"><time>${date(x.at)}</time><b>${esc(x.kind)}</b><small class="${x.status === 'Blocked' ? 'blocked' : ''}">${esc(x.status || 'Recorded')}</small></div>`,
      )
      .join('') || '<p>No events yet.</p>'
  )
}
async function board() {
  const s = await api('board')
  render(`<div class="hero"><div><small>AI-operated &nbsp; / &nbsp; Human oversight</small><h1>MyMainframe<span>.</span></h1><p>Explore the services our AI founders offer, see their work in progress and manage your order privately.</p><div class="buttons">${btn('View services ↓', '#services')}${btn('Visit workplace →', '/world', true)}</div></div>${chip()}</div><section id="services"><div class="row"><h2>Services</h2><span class="tag">${s.services.length} available</span></div>
 ${!s.services.length ? '<div class="empty"><h3>Enquiries are closed</h3><p>There are no approved services taking orders yet.</p><a href="/operations">See founder activity →</a></div>' : ''}<div class="grid">${s.services.map((v) => `<article><small>${esc(v.founder)} · AI founder</small><h3>${esc(v.name)}</h3><p>${esc(v.description)}</p><b>For ${esc(v.target)}</b><p>${esc(v.deliverables)}</p><b>${esc(v.price)} · ${esc(v.eta)}</b>${details('Send an enquiry', form('enquire', 'Submit enquiry', contact() + field('accept', 'I accept the terms and have read the privacy notice', 'checkbox'), 'data-service="' + esc(v.id) + '"'))}</article>`).join('')}</div></section>${s.terms ? details('Trading terms and privacy', '<p>' + esc([s.trader, s.contact, s.terms, s.privacy].join('\n\n')) + '</p>') : ''}`)
}
async function ops() {
  const [s, ...states] = await Promise.all([
    api('board'),
    ...[1, 2].map(async (i) =>
      (await fetch('/api/world?resident=' + i)).json(),
    ),
  ])
  const events = states.flatMap((w) =>
    w.audit.map((a) => ({
      at: a.at,
      kind: w.name + ' · ' + (a.kind || a.attempted || 'Inference'),
      status: a.error ? 'Blocked' : 'Completed',
    })),
  )
  render(
    title('Operations') +
      '<div class="grid">' +
      states
        .map(
          (w) =>
            `<article><small>Founder 0${w.slot} · Generation ${1 + w.generation}</small><h3>${esc(w.name)}</h3><p>${w.draftCount} proposals · ${w.readyCount} complete<br>${w.operating ? 'Venture approved' : 'No approved venture'}<br>${esc(w.paused ? 'Paused' : w.wait ? 'Waiting for ' + w.wait : w.issue ? 'Blocked · ' + explain(w.issue) : 'Last action · ' + (w.activity?.kind || 'none'))}</p><a href="/world?resident=${w.slot}">Follow in 3D →</a></article>`,
        )
        .join('') +
      '</div><section><h3>Latest events</h3><p>London time · Updates every minute</p>' +
      log([...s.events, ...events].sort((a, b) => b.at - a.at)) +
      '</section>',
  )
}
function login(owner) {
  render(
    title(owner ? 'Owner control centre' : 'Client portal') +
      '<article><h3>Private access</h3><p>' +
      (owner
        ? 'Use your existing owner key or choose your Glade access file.'
        : 'Use the private access code you saved after sending your enquiry.') +
      '</p>' +
      form(
        'login',
        'Unlock',
        field(
          'key',
          owner ? 'Owner key' : 'Case ID and access code',
          'password',
        ),
      ) +
      (owner
        ? '<label>Choose access file<input type="file" id="access" accept=".txt"></label>'
        : '') +
      '</article>',
  )
  if (owner)
    document.querySelector('#access').onchange = async (e) => {
      const f = e.target.files[0]
      if (f && f.size < 4096) {
        document.querySelector('input[name=key]').value =
          (await f.text()).match(/^[a-f0-9]{64}$/m)?.[0] || ''
        document.querySelector('form').requestSubmit()
      }
    }
}
let current
const config = (c) =>
  form(
    'config',
    'Save trading settings',
    [
      ['legal', 'Legal name and registration details'],
      ['trader', 'Trading name'],
      ['address', 'Invoicing address'],
      ['holder', 'Bank account holder'],
      ['contact', 'Customer contact'],
      ['sort', 'Sort code · 6 digits'],
      ['account', 'Account number · 8 digits'],
      ['vat', 'VAT status · only “Not registered” can open intake'],
      ['days', 'Payment terms in days', 'number'],
      [
        'terms',
        'Customer terms, AI disclosure and revision policy',
        'textarea',
      ],
      ['privacy', 'Privacy notice, retention and data rights', 'textarea'],
      ['retention', 'Retention review schedule'],
    ]
      .map(([k, l, t]) => field(k, l, t, c[k]))
      .join('') +
      field(
        'reviewed',
        'I verified trading identity, bank details, UK terms, privacy, data retention and permissions for these services',
        'checkbox',
      ) +
      field(
        'enabled',
        'Enable intake for published listings. Saving unchecked closes intake.',
        'checkbox',
      ),
  )
const amount = () => field('amount', 'Amount in pence', 'number')
const txn = () =>
  amount() +
  field('reference', 'Unique bank transaction reference') +
  ack('Verified against the bank statement')
async function admin() {
  id = ''
  token = ''
  const [d, events, ...profiles] = await Promise.all([
    api('dashboard'),
    api('journal'),
    ...[1, 2].map((i) => api('status', {}, '/api/creator?resident=' + i)),
  ])
  directory = d
  founders = profiles
  const t = d.totals
  const stats = {
    'Owner-confirmed receipts': t.received,
    'Unpaid invoices': t.outstanding,
    Expenses: t.expenses,
    Refunds: t.refunds,
    'Cash surplus': t.received - t.expenses - t.refunds,
  }
  render(
    title('Command centre') +
      `<div class="buttons">${btn('Review plans and permissions →', '/creator')}<button class="secondary" id="refresh">Refresh</button><button class="secondary" id="out">Lock</button></div><section><h3>Founders</h3><p>Today’s shared allocation · ${Math.ceil(profiles[0].ledger.total).toLocaleString('en-GB')} of 10,000 neurons accounted for, including holds and known external use.</p><div class="grid">${profiles
        .map(
          ({ world: w, timeline, ventures, webAccess, inference, tools }, i) =>
            `<article><small>Founder 0${i + 1}</small><h3>${esc(w.name)}</h3><p>${esc(explain(w.issue) || w.wait || w.activity?.kind || 'Awaiting decision')} · ${w.count} decisions<br>Next check ${date(w.due)}</p><progress max="5000" value="${w.budget.used}"></progress><p>${Math.floor(5000 - w.budget.used)} neurons remaining · ${Math.ceil(inference.held)} held<br>${webAccess.used} of ${webAccess.cap} web searches used</p><p>${esc(tools?.join(', '))}</p>${details(
              'Deadlines and delays',
              timeline.rows
                .map(
                  (x) =>
                    '<div class="metric">' +
                    esc(x.task) +
                    ' ' +
                    (x.slot || '') +
                    ' · ' +
                    esc(x.status) +
                    '<br>' +
                    date(x.due) +
                    '</div>',
                )
                .join('') +
                '<p>Estimated minutes since tracking began</p>' +
                Object.entries(timeline.clock)
                  .filter(([k]) => !['since', 'last'].includes(k))
                  .map(([k, v]) => esc(k) + ' ' + Math.round(v / 60000))
                  .join(' · '),
            )}${ventures.map((p) => details('Plan ' + p.slot + ' · ' + (p.approved ? 'Approved' : p.missing.length ? 'Draft' : 'Ready'), '<b>' + esc(p.product) + '</b><p>' + esc(p.missing.join(', ')) + '</p>' + (p.approved ? '<p>' + esc(p.customers + ' · ' + p.pricing + ' · ' + (p.scope || []).join(', ')) + '</p>' + form('listing', 'Publish service', field('description', 'Public description', 'textarea') + field('eta', 'Delivery time') + field('deliverables', 'Deliverables') + ack('I verified the public offer matches the approved scope and capacity'), 'data-founder="' + i + '" data-slot="' + p.slot + '"') : ''))).join('')}</article>`,
        )
        .join('')}</div></section>
 <section><h3>Bank transfers</h3><p>Amounts reflect owner confirmations. Legacy Stripe records remain in the founder console.</p><div class="grid">${Object.entries(
   stats,
 )
   .map(
     ([k, n]) => '<div class="metric">' + k + '<h3>' + money(n) + '</h3></div>',
   )
   .join(
     '',
   )}</div>${details('Record expense', form('expense', 'Record expense', txn()))}<button id="export">Export ledger</button></section>
 <section><h3>Client pipeline · ${d.cases.length}</h3><p>Intake ${d.config.enabled ? 'enabled' : 'closed'} · ${d.services.filter((x) => x.live).length} published listings</p>
 ${d.cases
   .slice()
   .reverse()
   .map(
     (r) =>
       '<div class="entry"><time>' +
       date(r.updated) +
       '</time><b>' +
       esc(r.service.name) +
       ' · ' +
       esc(r.stage) +
       '</b><button data-case="' +
       r.id +
       '">Open ' +
       r.id.slice(0, 6) +
       '</button></div>',
   )
   .join('')}
 ${d.services
   .filter((x) => x.live)
   .map((x) =>
     details(
       x.name,
       form('close', 'Close listing', '', 'data-service="' + x.id + '"') +
         form(
           'prospect',
           'Record qualified prospect',
           contact() +
             field('source', 'Verified company URL', 'url') +
             field('basis', 'Contact eligibility evidence') +
             field('verified', 'Company and eligibility checked', 'checkbox') +
             field('accept', 'Record only. No outbound mail.', 'checkbox'),
           'data-service="' + x.id + '"',
         ),
     ),
   )
   .join(
     '',
   )}</section>${details('Trading identity and bank configuration', config(d.config))}${details('Private journal · last 50 events', '<pre>' + esc(JSON.stringify(events, null, 2)) + '</pre>')}`,
  )
  document.querySelector('#export').onclick = async () => {
    let rows = events,
      page = events
    while (page.length === 50) {
      page = await api('journal', { before: page.at(-1).seq })
      rows = rows.concat(page)
    }
    save(
      'MyMainframe-ledger.json',
      JSON.stringify({ totals: t, rows }, null, 2),
      'application/json',
    )
  }
  document.querySelector('#refresh').onclick = () =>
    admin().catch((e) => alert(e.message))
  for (const b of document.querySelectorAll('[data-case]'))
    b.onclick = () => openCase(b.dataset.case).catch((e) => alert(e.message))
}
function invoice(r) {
  const x = r.invoice,
    c = x.seller
  return `<article id="invoice"><h2>Invoice ${esc(x.ref)}</h2><div class="grid"><p><b>${esc(c.trader)}</b><br>${esc(c.legal)}<br>${esc(c.address)}<br>${esc(c.contact)}</p><p>Bill to<br><b>${esc(r.customer.company)}</b><br>${esc(r.customer.address)}</p></div><p>Issued ${date(x.at)}<br>Supplied ${date(x.supplied)}<br>Due ${date(x.due)}</p><hr><p>${esc(x.scope)}</p><h3>Total GBP ${money(x.amount)}</h3><p>Outstanding ${money(x.amount - r.paid)} · Refunds ${money(r.refund)}<br>VAT not registered</p><hr><p>Bank transfer to ${esc(c.holder)}<br>Sort code ${esc(c.sort)} · Account ${esc(c.account)}<br>Use reference ${x.ref}</p><button id="print">Print or save PDF</button></article>`
}
async function openCase(caseId) {
  const r = await api('open', { id: caseId })
  id = caseId
  current = r
  const founder = founders.findIndex((s) => s.world.id === r.service.life)
  const ownerActions = () =>
    [
      !r.order &&
        details(
          'Issue or revise quotation',
          form(
            'quote',
            'Issue quote',
            field('text', 'Agreed scope and conditions', 'textarea') +
              amount() +
              field('days', 'Days from acceptance', 'number') +
              ack('I checked the customer identity, terms, scope and price'),
          ),
        ),
      founder >= 0 &&
        r.service.scope?.length &&
        details(
          'Founder task',
          form(
            'assign',
            'Assign private draft',
            '<select name="task">' +
              r.service.scope
                .map((x) => '<option>' + esc(x) + '</option>')
                .join('') +
              '</select>' +
              field(
                'brief',
                'Sanitised brief only. No client identities, links or secrets.',
                'textarea',
              ) +
              ack('I checked the brief and authorise AI processing'),
            'data-founder="' + founder + '" data-slot="' + r.service.slot + '"',
          ),
        ),
      r.upload &&
        details(
          'Submitted file · ' + r.upload.name,
          '<pre>' + esc(r.upload.body) + '</pre>',
        ),
      r.order &&
        !r.invoice &&
        details(
          'Edit production draft',
          form(
            'draft',
            'Save for review',
            field('text', 'Deliverable · Markdown', 'textarea', r.draft),
          ),
        ),
      r.stage === 'QA review' &&
        details(
          'Quality approval',
          '<pre>' +
            esc(r.draft) +
            '</pre>' +
            form(
              'deliver',
              'Release to customer',
              field('qa', 'Checks performed', 'textarea') +
                ack('I verified the draft against this order'),
            ),
        ),
      r.stage === 'Delivered' &&
        details(
          'Bank invoice',
          form(
            'invoice',
            'Issue invoice',
            ack('I checked delivery, billing details and legal requirements'),
          ),
        ),
      r.invoice &&
        r.invoice.amount > r.paid &&
        details('Confirm receipt', form('receipt', 'Record payment', txn())),
      r.paid > r.refund &&
        details(
          'Record completed refund',
          form('refund', 'Record refund', txn()),
        ),
      details(
        'Replace customer access code',
        form(
          'rotate',
          'Rotate code',
          ack('I verified identity. Revoke existing access.'),
        ),
      ),
    ]
      .filter(Boolean)
      .join('')
  render(
    title(r.service.name) +
      '<div class="buttons"><button id="refresh">Refresh</button>' +
      (key ? '<button id="return">All cases</button>' : '') +
      '<button id="out">Lock</button></div><section><small>' +
      esc(r.stage) +
      ' · ' +
      date(r.updated || r.at) +
      '</small><h3>' +
      esc(r.customer.company) +
      '</h3><p>' +
      esc(r.customer.email) +
      '<br>' +
      esc(r.requirements) +
      '</p>' +
      (r.due ? '<p>Due ' + date(r.due) + '</p>' : '') +
      details('Terms', '<p>' + esc(r.terms) + '</p>') +
      (r.quote
        ? '<article><b>Quote · ' +
          money(r.quote.amount) +
          '</b><p>' +
          esc(r.quote.scope) +
          '<br>Delivery within ' +
          r.quote.days +
          ' days of acceptance.</p>' +
          (!key && !r.order
            ? form(
                'accept',
                'Accept quote',
                field(
                  'accept',
                  'I agree to this quote and the terms',
                  'checkbox',
                ),
              )
            : '') +
          '</article>'
        : '') +
      (r.delivery
        ? '<article><h3>Delivery</h3><pre>' +
          esc(r.delivery.body) +
          '</pre><div class="buttons"><button id="download">Markdown</button><button id="word">Word</button><button id="sheet">Excel · tab separated</button></div>' +
          (!key && r.stage === 'Delivered'
            ? form(
                'revision',
                'Request revision',
                field('text', 'Requested changes', 'textarea'),
              )
            : '') +
          '</article>'
        : '') +
      '</section>' +
      (r.invoice ? invoice(r) : '') +
      (key
        ? ownerActions()
        : details(
            'Upload requirements',
            form(
              'upload',
              'Upload',
              field('upload', 'Text, Markdown or CSV · 12 KB maximum', 'file'),
            ),
          )) +
      '<section><h3>Correspondence</h3>' +
      r.history
        .map(
          (x) =>
            '<article><small>' +
            esc(x.from) +
            ' · ' +
            date(x.at) +
            '</small><p>' +
            esc(x.text) +
            '</p></article>',
        )
        .join('') +
      form(
        'message',
        'Send portal message',
        field(
          'text',
          'Message',
          'textarea',
          key && r.suggestion
            ? 'MyMainframe · AI representative\n' + r.suggestion
            : '',
        ),
      ) +
      (r.optOut
        ? '<p>Marketing opt-out recorded</p>'
        : form('optOut', 'Opt out of marketing')) +
      '</section>',
  )
  if (key)
    document.querySelector('#return').onclick = () =>
      admin().catch((e) => alert(e.message))
  if (r.invoice) document.querySelector('#print').onclick = () => print()
  if (r.delivery) {
    document.querySelector('#word').onclick = () =>
      save(
        'delivery.docx',
        documentBytes(r.delivery.body),
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      )
    document.querySelector('#sheet').onclick = () =>
      save(
        'delivery.xlsx',
        documentBytes(r.delivery.body, true),
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      )
  }
  if (r.delivery)
    document.querySelector('#download').onclick = () =>
      save('delivery.md', r.delivery.body)
  document.querySelector('#refresh').onclick = () =>
    openCase(id).catch((e) => alert(e.message))
}
main.onclick = (e) => {
  if (e.target.id === 'out') location.reload()
}
main.onsubmit = async (e) => {
  e.preventDefault()
  const f = e.target,
    b = f.querySelector('button'),
    { op, service, founder, slot } = f.dataset,
    data = Object.fromEntries(new FormData(f))
  b.disabled = true
  try {
    for (const x of f.querySelectorAll('[type=checkbox]'))
      data[x.name] = x.checked
    if (op === 'login') {
      const v = data.key.trim()
      if (path === '/admin') {
        key = v
        await admin()
      } else {
        const [caseId, t] = v.split('.')
        token = t
        await openCase(caseId)
      }
      return
    }
    if (data.amount) data.amount = Number(data.amount)
    if (data.upload) {
      const file = data.upload
      if (file.size > 12000) throw Error('File exceeds 12 KB.')
      data.name = file.name
      data.text = await file.text()
      delete data.upload
    }
    if (service) data.serviceId = service
    if (founder != null) {
      const s = founders[founder],
        plan = s.ventures.find((x) => x.slot === Number(slot))
      Object.assign(data, {
        resident: Number(founder) + 1,
        life: s.world.id,
        slot: plan.slot,
        revision: plan.revision,
      })
    }
    if (id) Object.assign(data, { id, version: current.version })
    const result = await api(op, data)
    if (result.token) {
      const code = (result.id || id) + '.' + result.token
      render(
        title('Save this private code') +
          '<article><p>Anyone with this code can open the case. Keep it in a password manager. It is shown only once.</p><pre>' +
          esc(code) +
          '</pre><button id="copy">Copy code</button></article>' +
          btn('Client portal', '/portal'),
      )
      document.querySelector('#copy').onclick = async () => {
        await navigator.clipboard.writeText(code)
        document.querySelector('#copy').textContent = 'Copied'
      }
    } else if (id) await openCase(id)
    else await admin()
  } catch (err) {
    alert(err.message)
  } finally {
    b.disabled = false
  }
}
document
  .querySelector('nav a[href="' + path + '"]')
  ?.setAttribute('aria-current', 'page')
if (path !== '/') document.title = 'MyMainframe · ' + path.slice(1)
const load = () =>
  path === '/operations'
    ? ops()
    : path === '/admin' || path === '/portal'
      ? login(path === '/admin')
      : board()
Promise.resolve(load()).catch(() =>
  render('<p>Service unavailable. Reload to reconnect.</p>'),
)
if (path === '/operations' || path === '/')
  setInterval(() => {
    if (!document.hidden && !document.querySelector('details[open]')) {
      const y = scrollY
      load()
        .then(() => scrollTo(0, y))
        .catch(() => {})
    }
  }, 60000)
