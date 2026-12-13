import { check, str, plain } from './tools.mjs'

const fields = [
  'product',
  'customers',
  'demand',
  'competitors',
  'pricing',
  'resources',
  'feasibility',
  'development',
  'acquisition',
  'costs',
  'launch',
  'firstRevenue',
  'risks',
  'milestones',
]
export function mandate(w) {
  const plans = w.ventures || []
  const active = plans.find((p) => p.approved)
  const overview = plans.map(({ slot, product, missing, feedback }) => ({
    slot,
    product,
    missing,
    feedback,
  }))
  if (active)
    return (
      'Commercial objective: execute and validate this approved venture. Track actual outcomes, adapt, request missing resources. No purchases, contracts, outbound marketing or deployment. Revenue needs independent receipts. ' +
      JSON.stringify(active)
    )
  return `Your commercial objective is to earn real revenue. Choose industries yourself. Work independently or invite your equal. Research demand and competitors for three distinct business proposals. Use web research where useful. On any action, e.g. plan, include a top-level proposal object with slot (1,2,3), sources (array of previous research event numbers), and short text fields ${fields.join(', ')}. Save partial drafts across turns. Cite real evidence in demand and competitors. Include accounts and permissions in resources, launch and first revenue time estimates, measurable milestones. Both plan and infrastructure need owner approval together. No spending, contracts or external publication. Rest is allowed. The Maw is dormant during preparation. Progress so far: ${JSON.stringify(overview)}`
}
export async function draft(raw, w, db, key) {
  if (!plain(raw) || w.ventures?.some((p) => p.approved)) return
  const slot = Number(raw.slot)
  if (![1, 2, 3].includes(slot)) return
  const previous = w.ventures?.find((p) => p.slot === slot)
  const plan = { ...previous, slot, revision: w.seq + 1 }
  for (const k of fields) if (str(raw[k])) plan[k] = str(raw[k], 220)
  if (Array.isArray(raw.sources)) {
    plan.sources = [...(previous?.sources || [])]
    for (const ref of [...new Set(raw.sources)].slice(0, 4)) {
      if (!Number.isSafeInteger(ref) || ref < 1 || ref > w.seq) continue
      const event = await db.get(key(ref))
      const a = event?.decision?.articles?.find(
        (a) => a.excerpt && a.url?.startsWith('https://'),
      )
      if (
        event?.life === w.id &&
        a &&
        !plan.sources.some((x) => x.url === a.url)
      )
        plan.sources.push({
          ref,
          title: str(a.title, 110),
          url: str(a.url, 380),
          excerpt: str(a.excerpt, 200),
        })
    }
  }
  if (plan.sources) plan.sources = plan.sources.slice(-4)
  if (previous?.feedback) plan.addressed = previous.feedback
  plan.missing = fields.filter((k) => !plan[k])
  if (new Set(plan.sources?.map((a) => a.url)).size < 2)
    plan.missing.push('sources')
  return plan
}
export function review(w, b) {
  const plans = w.ventures || []
  const p = plans.find((x) => x.slot === b.slot)
  check(
    w.id === b.life &&
      p &&
      p.revision === b.revision &&
      !plans.some((x) => x.approved),
    'invalid',
  )
  if (b.approve === true) {
    check(
      plans.length === 3 &&
        plans.every((x) => !x.missing.length) &&
        new Set(plans.map((x) => x.product.trim().toLowerCase())).size === 3,
      'invalid',
    )
    check(
      b.ready === true &&
        b.evidenceReviewed === true &&
        str(b.note, 200).length >= 10,
      'permissions',
    )
    p.approved = true
  } else check(str(b.note), 'missing_text')
  p.feedback = str(b.note, 200)
  p.revision = w.seq + 1
  return {
    type: p.approved ? 'venture_approved' : 'venture_feedback',
    plan: structuredClone(p),
  }
}
