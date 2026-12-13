import { check, str } from './tools.mjs'
const hash = async (value) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)),
    ),
    (x) => x.toString(16).padStart(2, '0'),
  ).join('')
const money = (n) => Number.isSafeInteger(n) && n >= 0 && n <= 99999999
export async function payment(b, w, request = fetch) {
  check(
    w.ventures?.some((x) => x.approved) &&
      b.life === w.id &&
      /^ch_[A-Za-z0-9]{6,90}$/.test(b.charge) &&
      /^rk_live_[A-Za-z0-9_]{12,240}$/.test(b.secret),
    'permissions',
  )
  const r = await request(
    'https://api.stripe.com/v1/charges/' +
      b.charge +
      '?expand%5B%5D=balance_transaction',
    { redirect: 'error', headers: { Authorization: 'Bearer ' + b.secret } },
  )
  check(r.ok, 'provider')
  const c = await r.json(),
    tx = c.balance_transaction
  check(
    c.id === b.charge &&
      c.metadata?.glade_life === w.id &&
      c.livemode === true &&
      c.paid === true &&
      c.status === 'succeeded' &&
      c.captured === true &&
      c.currency === 'gbp' &&
      tx?.currency === 'gbp' &&
      tx.source === c.id &&
      money(tx.fee) &&
      money(c.amount_captured) &&
      c.amount_captured > 0 &&
      money(c.amount_refunded) &&
      c.amount_refunded <= c.amount_captured,
    'receipt',
  )
  return {
    id: await hash(c.id),
    amount: c.disputed ? 0 : c.amount_captured - c.amount_refunded,
    fee: tx.fee,
    customer: typeof c.customer === 'string' ? await hash(c.customer) : null,
  }
}
export async function account(db, w, b, p) {
  check(b.life === w.id && w.ventures?.some((x) => x.approved), 'permissions')
  const m = (w.balance ??= {
    revenue: 0,
    fees: 0,
    costs: 0,
    customers: 0,
    profit: 0,
  })
  const prefix = 'ledger:' + w.id + ':'
  if (b.op === 'cost') {
    const ref = str(b.reference, 90).trim().toLowerCase()
    check(ref.length >= 6 && money(b.pence) && b.pence > 0, 'invalid')
    const id = await hash(ref)
    check(!(await db.get(prefix + id)), 'duplicate')
    await db.put(prefix + id, b.pence)
    m.costs += b.pence
    m.profit -= b.pence
    return { type: 'owner_cost', id, pence: b.pence }
  }
  const old = await db.get(prefix + p.id)
  if (old) check(old.customer === p.customer, 'customer')
  if (p.customer && !!old?.amount !== !!p.amount) {
    const k = prefix + 'buyer:' + p.customer,
      n = (await db.get(k)) || 0,
      next = n + (p.amount ? 1 : -1)
    await db.put(k, next)
    m.customers += Number(next > 0) - Number(n > 0)
  }
  m.revenue += p.amount - (old?.amount || 0)
  m.fees += p.fee - (old?.fee || 0)
  m.profit = m.revenue - m.costs - m.fees
  await db.put(prefix + p.id, p)
  return { type: 'stripe_reconciliation', payment: p }
}
