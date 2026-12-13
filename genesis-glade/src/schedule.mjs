const hour = 3600000
export function timetable(w, now, signals = []) {
  const plans = w.ventures || [],
    rows = [],
    clock = w.workClock || {}
  function add(task, start, h, done, slot) {
    const due = start + h * hour
    rows.push({
      task,
      slot,
      due,
      status: done
        ? 'submitted'
        : w.wait || w.issue || w.paused
          ? 'blocked'
          : now >= due
            ? 'review'
            : 'open',
    })
  }
  const initial = plans.filter((x) => x.slot <= 3)
  add('Three offers', w.born, 0.5, initial.length === 3)
  add(
    'Market validation',
    w.born,
    1,
    initial.length === 3 &&
      initial.every(
        (x) =>
          !x.missing.some((k) =>
            ['demand', 'sources', 'competitors'].includes(k),
          ),
      ),
  )
  add(
    'Review packet',
    w.born,
    1.5,
    initial.length === 3 && initial.every((x) => !x.missing.length),
  )
  for (const p of plans) {
    if (p.feedbackAt && !p.approved && p.feedback !== p.addressed)
      add('Revision', p.feedbackAt, 0.5, false, p.slot)
    if (p.approvedAt)
      for (const [task, h] of [
        ['Development', 2],
        ['Listing and sample', 3],
        ['Qualified prospects', 4],
        ['Campaign', 6],
        ['Performance review', 24],
        ['First verified receipt', 168],
      ])
        add(
          task,
          p.approvedAt,
          h,
          !!(
            p.receipts?.[task] ||
            signals.find((x) => x.slot === p.slot)?.receipts?.[task]
          ),
          p.slot,
        )
  }
  return { elapsed: now - w.born, clock, rows }
}
export function accountTime(w, now) {
  const s = (w.workClock ??= {
    since: now,
    last: now,
    active: 0,
    infrastructure: 0,
    owner: 0,
    customer: 0,
    idle: 0,
  })
  const dt = Math.max(0, now - s.last)
  const reason =
    w.paused || w.wait === 'owner'
      ? 'owner'
      : w.issue || w.wait === 'infrastructure'
        ? 'infrastructure'
        : w.wait === 'customer'
          ? 'customer'
          : null
  if (reason) s[reason] += dt
  else {
    const active = Math.min(
      dt,
      Math.max(0, now - Math.max(s.last, w.restUntil || 0)),
      900000,
    )
    s.active += active
    s.idle += dt - active
  }
  s.last = now
}
