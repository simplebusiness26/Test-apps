let key = ''
export function creator({
  body,
  node,
  button,
  open,
  download,
  when,
  workCard,
}) {
  let slot =
    new URLSearchParams(location.search).get('resident') === '2' ? 2 : 1
  async function call(op, arg = {}) {
    const res = await fetch('/api/creator?resident=' + slot, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + key,
      },
      body: JSON.stringify({ op, ...arg }),
      redirect: 'error',
    })
    if (!res.ok)
      throw Error(
        res.status === 404
          ? 'Key not recognised.'
          : res.status === 409
            ? 'The action could not be applied. Check available space and whether a decision is underway.'
            : 'Console unavailable.',
      )
    return res.json()
  }
  function login(message) {
    open('Creator console')
    const input = node('input')
    input.placeholder = 'Private creator key'
    input.type = 'password'
    input.autocomplete = 'current-password'
    input.autocapitalize = 'none'
    const upload = node('input')
    upload.type = 'file'
    upload.accept = '.txt,text/plain'
    upload.hidden = true
    upload.onchange = async () => {
      const file = upload.files?.[0]
      if (!file || file.size > 4096)
        return login('Choose the small Glade access text file.')
      const match = (await file.text()).match(/^[a-f0-9]{64}$/m)
      if (!match) return login('Access key missing from file.')
      input.value = match[0]
      upload.value = ''
      go.click()
    }
    input.spellcheck = false
    const go = button('Unlock', async () => {
      key = input.value.trim()
      input.value = ''
      go.disabled = true
      await dashboard()
    })
    input.onkeydown = (e) => {
      if (e.key === 'Enter') go.click()
    }
    body.append(
      node(
        'p',
        message ||
          'Your key stays in this tab until you lock the console or reload.',
      ),
      input,
      go,
      upload,
      button('Unlock with access file', () => upload.click(), 'subtle'),
      node(
        'p',
        'Select Glade-Access.txt from Files. Only the key is used.',
        'muted',
      ),
    )
  }
  async function backup(b, note) {
    b.disabled = true
    try {
      let page = await call('backup'),
        { state, life, end } = page,
        events = []
      if (!state || state.seq !== end || state.id !== life)
        throw Error('Try again at a decision boundary.')
      while (true) {
        if (page.life !== life || page.end !== end)
          throw Error('Backup interrupted.')
        events.push(...page.events)
        note.textContent =
          'Received ' + events.length + ' of ' + end + ' records'
        if (!page.next) break
        page = await call('backup', { offset: page.next, end })
      }
      if (
        events.length !== end ||
        events.some((e, i) => e.life !== life || e.id !== i + 1)
      )
        throw Error('Backup incomplete.')
      download(
        new Blob([JSON.stringify({ state, events })], {
          type: 'application/json',
        }),
        'Glade-private-' + end + '.json',
      )
      note.textContent =
        'Verified ' + end + ' records. Keep the downloaded file private.'
    } catch (e) {
      note.textContent = e.message
    } finally {
      b.disabled = false
    }
  }
  async function dashboard(message) {
    let s
    try {
      s = await call('status')
    } catch (e) {
      key = ''
      return login(e.message)
    }
    open('Creator console')
    const w = s.world,
      note = node('p', message || '', 'muted')
    const info = node('div', null, 'details')
    info.append(
      node('small', 'Worker · ' + s.version.slice(0, 9)),
      node('h3', w.name || 'Awaiting identity'),
      node(
        'p',
        w.count +
          (w.count === 1 ? ' decision · ' : ' decisions · ') +
          w.calls +
          ' calls\n' +
          w.budget.used.toFixed(2) +
          ' of ' +
          w.budget.cap +
          ' neurons today\n' +
          (s.alarm ? 'Next wake ' + when(s.alarm) : 'Clock paused') +
          '\nArchive ' +
          s.replica +
          ' / ' +
          w.seq +
          ' · Schema ' +
          w.schema,
      ),
    )
    const checks = {
      diary: 'Diary page',
      creation: 'Creation',
      project: 'Completed project',
      request: 'Request from inhabitant',
      style: 'Appearance choice',
      research: 'Research',
      rename: 'Renaming',
    }
    const report = node('details')
    report.append(node('summary', 'Independent activity · first records'))
    for (const [id, title] of Object.entries(checks)) {
      const first = s.firsts?.[id]
      report.append(
        node(
          'p',
          title +
            ' · ' +
            (first
              ? '#' + first.id + ' · ' + when(first.at)
              : 'Not recorded yet'),
          'muted',
        ),
      )
    }
    info.append(report)
    if (s.stats)
      report.append(
        node(
          'p',
          s.stats.discoveries +
            ' sources · ' +
            s.stats.revisions +
            ' builds · ' +
            s.stats.checks +
            ' checks · ' +
            s.stats.sharedIdeas +
            ' messages · ' +
            (s.reviewCount || 0) +
            ' reflections',
        ),
      )
    if (s.interests?.length)
      report.append(
        node('p', 'Interests · ' + s.interests.map((x) => x.topic).join(', ')),
      )

    if (s.ledger)
      info.append(
        node(
          'p',
          'Shared allowance · ' +
            Math.ceil(s.ledger.total) +
            ' / 10,000 including reservations and known outside usage',
        ),
      )
    if (s.plan)
      info.append(
        node('p', 'Current aim · ' + s.plan.aim),
        ...s.plan.steps.map((t) => node('p', (t.done ? '✓ ' : '○ ') + t.task)),
      )
    info.append(
      button(
        'Switch to the other resident',
        () => {
          slot = 3 - slot
          dashboard()
        },
        'subtle',
      ),
    )
    for (const r of s.requests.filter((r) => r.status === 'approved for setup'))
      info.append(node('p', 'Awaiting setup · ' + r.title))

    const act = async (op, args, msg) => {
      try {
        await call(op, args)
        await dashboard(msg)
      } catch (e) {
        note.textContent = e.message
        note.scrollIntoView({ block: 'center' })
      }
    }
    function selector(defaultValue) {
      const select = node('select')
      select.setAttribute('aria-label', 'Choose an expansion')
      for (const mod of s.modules) {
        const o = node('option', mod)
        o.value = mod
        o.selected = mod === defaultValue
        o.disabled = s.tools.includes(mod)
        select.append(o)
      }
      return select
    }
    const pick = selector(),
      input = node('input')
    input.placeholder = 'What would you like to add?'
    input.maxLength = 160
    body.append(
      info,
      note,
      node('h3', 'Expand the world'),
      node(
        'p',
        'Install a building, furnishing, land plot or tool. Requests are saved for your review. New executable tools need a reviewed release.',
        'muted',
      ),
      pick,
      button('Install selection', () =>
        act('install', { module: pick.value }, 'Installed ' + pick.value),
      ),
      input,
      button(
        'Add request',
        () => act('request', { text: input.value }, 'Request saved.'),
        'subtle',
      ),
    )
    for (const mod of s.tools)
      body.append(
        button(
          'Disable ' + mod,
          () => act('disable', { module: mod }, 'Disabled ' + mod),
          'subtle',
        ),
      )
    body.append(
      button(
        'Test research and calculator',
        async (e) => {
          e.currentTarget.disabled = true
          try {
            const d = await call('diagnostics')
            note.textContent =
              'Numeric test · ' +
              d.test.output[0] +
              ' · Research · ' +
              (d.source.error ||
                d.source
                  .map((x) => x.title + ' (' + x.characters + ' characters)')
                  .join(', '))
          } catch (error) {
            note.textContent = error.message
          }
          note.scrollIntoView({ block: 'center' })
        },
        'subtle',
      ),
    )
    const pending = s.requests.filter((x) => x.status === 'pending')
    body.append(node('h3', 'Requests · ' + pending.length))
    for (const item of pending) {
      const card = node('article'),
        m = selector(item.suggested)
      card.append(
        node('small', item.by + ' · #' + item.id),
        node('p', item.title),
      )
      card.append(node('small', item.category || 'expansion'))
      if (item.permissions)
        card.append(node('p', 'Requested scope · ' + item.permissions))
      card.append(
        button(
          'Approve for manual setup',
          () =>
            act(
              'review',
              {
                id: item.id,
                note: 'Owner approved review. No service provisioned.',
              },
              'Awaiting secure setup.',
            ),
          'subtle',
        ),
      )
      if (item.reason) card.append(node('p', item.reason))
      card.append(
        m,
        button('Approve and install', () =>
          act(
            'resolve',
            { id: item.id, approve: true, module: m.value },
            'Approved.',
          ),
        ),
        button(
          'Decline',
          () => act('resolve', { id: item.id, approve: false }, 'Declined.'),
          'subtle',
        ),
      )
      if (item.category === 'account') {
        m.hidden = true
        for (const b of card.querySelectorAll('button'))
          if (b.textContent === 'Approve and install') b.remove()
      }
      body.append(card)
    }
    const bar = node('p', '', 'muted')
    body.append(
      node('h3', 'Continuity'),
      node(
        'p',
        'Checkpoints preserve history. Version changes travel through the deployment bridge. This console cannot overwrite a later life with an earlier one.',
        'muted',
      ),
      button(
        'View saved creations',
        async () => {
          open('Saved creations')
          const list = node('section')
          let before
          const more = button('Older records', async () => {
            more.disabled = true
            try {
              const result = await call('works', { before })
              for (const e of result.creations)
                list.append(
                  node('small', e.work.share ? 'Public' : 'Private'),
                  workCard(e, 'Creations'),
                )
              if (!list.children.length && !result.before)
                list.append(node('p', 'No creations have been saved yet.'))
              before = result.before
              more.hidden = !before
            } catch {
              more.textContent = 'Retry'
            } finally {
              more.disabled = false
            }
          })
          body.append(
            button('Back to console', () => dashboard(), 'subtle'),
            list,
            more,
          )
          more.click()
        },
        'subtle',
      ),
      button('Save checkpoint', () =>
        act('checkpoint', {}, 'Checkpoint saved.'),
      ),
      button(
        'Verify second copy',
        async () => {
          try {
            const v = await call('verify')
            bar.textContent = v.ok
              ? 'Matched birth, identity, memory and sequence at #' +
                v.seq +
                '.'
              : 'The copies need attention.'
          } catch (e) {
            bar.textContent = e.message
          }
        },
        'subtle',
      ),
      button(
        'Download private backup',
        (e) => backup(e.currentTarget, bar),
        'subtle',
      ),
      bar,
      button(
        w.paused ? 'Resume clock' : 'Pause clock',
        () => act(w.paused ? 'resume' : 'pause', {}, 'Clock updated.'),
        'subtle',
      ),
      button('Lock console', () => {
        key = ''
        login('Console locked.')
      }),
    )
  }
  if (key) dashboard()
  else login()
}
