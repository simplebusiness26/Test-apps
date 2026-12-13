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
  'permissions',
  'risks',
  'milestones',
]
export function missing(p) {
  const absent = fields.filter(
    (k) =>
      !str(p[k]) ||
      /\b(tbd|tbc|unknown|pending|to be (determined|confirmed|researched)|placeholder|nondetermined|unspecified|not available|not applicable here|coming soon|not yet|awaiting|todo|lorem ipsum)\b|^[-?.]+$|^n\/?a$/i.test(
        str(p[k], 220),
      ),
  )
  const links = new Set()
  for (const item of p.sources || []) {
    try {
      const u = new URL(item.url)
      if (
        u.protocol === 'https:' &&
        item.excerpt &&
        Number.isSafeInteger(item.ref)
      )
        links.add(u.origin + u.pathname + u.search)
    } catch {}
  }
  for (const k of fields)
    if (
      !absent.includes(k) &&
      ((/^(none|tbd|n[ /.-]?a|test|yes|no|later|pending|research required|in progress|\?+)$/i.test(
        str(p[k], 220),
      ) &&
        !['costs', 'permissions', 'resources'].includes(k)) ||
        /\[[^\]]{4,}\]/.test(p[k]) ||
        (['demand', 'competitors', 'feasibility', 'milestones'].includes(k) &&
          p[k].length < 12))
    )
      absent.push(k)
  if (links.size < 2) absent.push('sources')
  return absent
}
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
      'Commercial objective: execute and validate this approved venture. Track actual outcomes, adapt, request missing resources. List new offers in proposal with slot, the same full fields and numeric sources. Use only approved scopes via the private work queue. Submit anything beyond scope to owner review. You may propose another business with a new slot 4 to 8 without changing approved work. Revenue needs independent receipts. ' +
      JSON.stringify(
        plans.filter((p) => p.approved).map(({ sources, ...rest }) => rest),
      )
    )
  return `Your commercial objective is to earn real revenue. Choose industries yourself. Work independently or invite your equal. Research demand and competitors for three distinct business proposals. Use web research where useful. On any action, e.g. plan, include a top-level proposal object with slot (1,2,3), sources (array of previous research event numbers), and short text fields ${fields.join(', ')}. Save partial drafts across turns. Cite real evidence in demand and competitors. Include accounts and permissions in resources, launch and first revenue time estimates, measurable milestones. Both plan and infrastructure need owner approval together. No spending, contracts or external publication. Rest is allowed. The Maw is dormant during preparation. Progress so far: ${JSON.stringify(overview)}`
}
export async function draft(raw, w, db, key) {
  if (!plain(raw)) return
  const slot = Number(raw.slot)
  if (
    !Number.isInteger(slot) ||
    slot < 1 ||
    slot > 8 ||
    (slot > 3 && !w.ventures?.some((p) => p.approved))
  )
    return
  const previous = w.ventures?.find((p) => p.slot === slot)
  if (previous?.approved) return
  const plan = { ...previous, slot, revision: w.seq + 1 }
  for (const k of fields) if (str(raw[k])) plan[k] = str(raw[k], 220)
  if (Array.isArray(raw.sources)) {
    plan.sources = [...(previous?.sources || [])]
    for (const ref of [...new Set(raw.sources)].slice(0, 4)) {
      if (!Number.isSafeInteger(ref) || ref < 1 || ref > w.seq) continue
      const event = await db.get(key(ref))
      for (const a of (event?.decision?.articles || []).filter(
        (a) => a.excerpt && a.url?.startsWith('https://'),
      ))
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
  if (
    previous?.feedback &&
    (fields.some((k) => plan[k] !== previous[k]) ||
      plan.sources?.length > previous.sources?.length)
  )
    plan.addressed = previous.feedback
  plan.missing = missing(plan)
  return plan
}
export function review(w, b) {
  const plans = w.ventures || []
  const p = plans.find((x) => x.slot === b.slot)
  check(
    w.id === b.life && p && p.revision === b.revision && !p.approved,
    'invalid',
  )
  if (b.approve === true) {
    check(!p.feedback || p.feedback === p.addressed, 'review')
    check(
      [1, 2, 3].every((i) =>
        plans.some((x) => x.slot === i && (x.approved || !missing(x).length)),
      ) &&
        !missing(p).length &&
        plans
          .filter((x) => x !== p && x.product)
          .every(
            (x) =>
              x.product.toLowerCase().replace(/[^a-z0-9]/g, '') !==
              p.product.toLowerCase().replace(/[^a-z0-9]/g, ''),
          ),
      'invalid',
    )
    check(
      b.ready === true &&
        b.evidenceReviewed === true &&
        str(b.note, 200).length >= 10,
      'permissions',
    )
    p.approved = true
    p.approvedAt = Date.now()
    p.scope = ['production', 'reply'].filter(
      (k) => Array.isArray(b.scope) && b.scope.includes(k),
    )
  } else check(str(b.note), 'missing_text')
  p.feedbackAt = Date.now()
  p.feedback = str(b.note, 200)
  p.revision = w.seq + 1
  return {
    type: p.approved ? 'venture_approved' : 'venture_feedback',
    plan: structuredClone(p),
  }
}
