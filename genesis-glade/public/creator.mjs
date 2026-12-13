import { pendingName, displayFounder } from './founder.mjs'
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
  async function call(op, arg = {}, target = slot) {
    const res = await fetch('/api/creator?resident=' + target, {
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
        events.at(-1)?.life !== life ||
        events.some(
          (e, i) =>
            e.id !== i + 1 ||
            (i > 0 &&
              (e.type === 'succession'
                ? e.death.id !== events[i - 1].life
                : e.life !== events[i - 1].life)),
        )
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
    let s, residents
    try {
      residents = await Promise.all([1, 2].map((i) => call('status', {}, i)))
      s = residents[slot - 1]
    } catch (e) {
      key = ''
      return login(e.message)
    }
    open('Creator console')
    const shown = (r) =>
      displayFounder(r.world, residents.find((x) => x.slot !== r.slot)?.world)
    const founderLabel = shown(s)
    const w = s.world,
      note = node('p', message || '', 'muted')
    const info = node('div', null, 'details')
    info.append(
      node('small', 'Worker · ' + s.version.slice(0, 9)),
      node('h3', founderLabel),
      node(
        'p',
        w.count +
          (w.count === 1 ? ' decision · ' : ' decisions · ') +
          w.calls +
          ' calls\n' +
          w.budget.used.toFixed(2) +
          ' of ' +
          w.budget.cap +
          ' neurons including holds\n' +
          (s.alarm ? 'Next wake ' + when(s.alarm) : 'Clock paused') +
          '\nArchive ' +
          s.replica +
          ' / ' +
          w.seq +
          ' · Schema ' +
          w.schema,
      ),
    )
    if (s.inference) {
      const m = s.inference
      info.append(
        node(
          'p',
          m.tokens.toFixed(2) +
            ' neurons from token counts · ' +
            m.held.toFixed(2) +
            ' reserved or unconfirmed',
        ),
      )
      if (m.at && m.sample)
        info.append(
          node(
            'p',
            'Cloudflare account snapshot at ' +
              when(Number(m.at)) +
              ' · ' +
              Number(m.sample).toFixed(2) +
              ' neurons since midnight UTC' +
              (m.previous
                ? ' · preceding UTC day ' + Number(m.previous).toFixed(2)
                : ''),
          ),
        )
      const probe = residents[0]?.inference?.probe
      if (probe)
        for (const r of probe.runs)
          info.append(
            node(
              'p',
              when(r.at) +
                ' · ' +
                r.model.split('/').pop() +
                ' · ' +
                (r.accepted
                  ? 'Provider accepted test'
                  : 'Provider refused test ' + (r.code || r.kind)),
            ),
          )
      if (w.issue === 'quota')
        body.append(
          node(
            'p',
            w.name +
              ' · Cloudflare has paused AI calls. No commercial penalty.' +
              (s.alarm ? ' Next check ' + when(s.alarm) : ''),
            'details',
          ),
        )
    }
    if (s.failedQueries?.length) {
      const failures = node('details')
      failures.append(node('summary', 'Recent research problems'))
      for (const f of s.failedQueries)
        failures.append(
          node(
            'p',
            '#' +
              f.id +
              ' · ' +
              f.service +
              ' · ' +
              f.topic +
              ' · ' +
              f.error.replaceAll('_', ' '),
          ),
        )
      info.append(failures)
    }
    if (s.recovered?.length)
      info.append(
        node(
          'p',
          s.recovered.length +
            ' recovered programs · included in saved creations',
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
          s.ledger.providerUntil > Date.now()
            ? 'Cloudflare quota hold · next check ' +
                when(s.ledger.providerUntil)
            : s.ledger.external === 10000
              ? 'Cloudflare quota hold · decisions paused until the next UTC reset.'
              : 'Shared allowance · ' +
                Math.ceil(s.ledger.total) +
                ' / 10,000 including reservations and known outside usage',
        ),
      )
    if (s.plan)
      info.append(
        node('p', 'Current aim · ' + s.plan.aim),
        ...s.plan.steps.map((t) => node('p', (t.done ? '✓ ' : '○ ') + t.task)),
      )
    const choices = node('div', null, 'residentChoices')
    const pendingCount = (r) =>
      r.requests.filter((x) => x.by === 'inhabitant' && x.status === 'pending')
        .length
    for (const r of residents) {
      const choice = button(
        shown(r) + ' · ' + pendingCount(r),
        async () => {
          if (slot === r.slot) return
          slot = r.slot
          body.replaceChildren(node('p', 'Loading ' + r.world.name + '…'))
          await dashboard()
        },
        r.slot === slot ? '' : 'subtle',
      )
      choice.setAttribute('aria-pressed', String(r.slot === slot))
      choices.append(choice)
    }
    if (!message) note.hidden = true
    body.append(choices, note, node('h3', 'What they need'))
    for (const r of residents) {
      const line = node('div', null, 'details')
      line.append(node('strong', shown(r)))
      const asks = r.requests.filter(
        (x) =>
          x.by === 'inhabitant' &&
          ['pending', 'approved for setup'].includes(x.status),
      )
      if (!asks.length) line.append(node('p', 'No open requests.', 'muted'))
      for (const ask of asks) {
        line.append(
          node(
            'small',
            ask.status === 'pending' ? 'Needs a decision' : 'Waiting for setup',
          ),
          node('strong', ask.title),
          node('p', ask.reason),
        )
        if (r.slot !== slot && ask.status === 'pending')
          line.append(
            button(
              'Review for ' + r.world.name,
              () => choices.children[r.slot - 1].click(),
              'subtle',
            ),
          )
      }
      body.append(line)
    }
    const optional = node('details', null, 'options')
    optional.append(node('summary', 'Add something for ' + founderLabel))
    const profile = node('details', null, 'options')
    profile.append(
      node('summary', founderLabel + ' · activity and budget'),
      info,
    )
    let busy = false
    const act = async (op, args, msg) => {
      if (busy) return
      busy = true
      body.inert = true
      try {
        await call(op, args)
        await dashboard(msg)
      } catch (e) {
        note.hidden = false
        note.textContent = e.message
        note.scrollIntoView({ block: 'center' })
      } finally {
        busy = false
        body.inert = false
      }
    }
    const business = node('details', null, 'options')
    business.open = true
    const plans = s.ventures || []
    const complete = plans.filter((x) => !x.missing.length).length
    const active = plans.find((x) => x.approved)
    business.append(
      node('summary', 'Business plans · ' + founderLabel),
      node(
        'p',
        active
          ? 'Approved · ' + active.product
          : plans.length +
              ' of 3 started · ' +
              complete +
              ' of 3 ready for review. Each plan needs two saved sources and a resource list.',
      ),
    )
    for (const p of plans) {
      const box = node('details', null, 'options')
      box.append(
        node('summary', 'Plan ' + p.slot + ' · ' + (p.product || 'Draft')),
      )
      for (const [k, v] of Object.entries(p))
        if (typeof v === 'string')
          box.append(node('strong', k.replace(/([A-Z])/g, ' $1')), node('p', v))
      for (const a of p.sources || [])
        box.append(
          node('strong', '#' + a.ref + ' ' + a.title),
          node('p', a.url),
          node('p', a.excerpt),
        )
      if (p.missing.length)
        box.append(node('p', 'Missing · ' + p.missing.join(', ')))
      if (!p.approved) {
        const grants = ['production', 'reply'].map((k, i) => {
          const label = node(
            'label',
            i ? ' Allow private support drafts' : ' Allow production drafts',
          )
          const input = node('input')
          input.type = 'checkbox'
          input.value = k
          label.prepend(input)
          box.append(label)
          return input
        })
        const note = node('textarea')
        note.placeholder = 'Feedback or resources verified'
        const send = (approve) => {
          if (note.value.trim().length < 10)
            return alert('Add a short review first.')
          if (
            approve &&
            !confirm(
              'I checked the evidence and confirmed every required resource is available at £0. Approve this plan and its infrastructure together?',
            )
          )
            return
          act(
            'reviewVenture',
            {
              life: w.id,
              slot: p.slot,
              revision: p.revision,
              note: note.value,
              approve,
              ready: approve,
              evidenceReviewed: approve,
              scope: grants.filter((x) => x.checked).map((x) => x.value),
            },
            'Review saved.',
          )
        }
        box.append(
          note,
          button('Request revision', () => send(false), 'subtle'),
        )
        if (
          !p.missing.length &&
          [1, 2, 3].every((i) =>
            plans.some((x) => x.slot === i && !x.missing.length),
          )
        )
          box.append(button('Approve plan and resources', () => send(true)))
      }
      business.append(box)
    }
    const a = s.assessment
    const maw = node('section', null, 'details')
    note.after(maw)
    maw.append(
      node(
        'small',
        'The Maw · ' +
          founderLabel +
          ' · Generation ' +
          (1 + (w.generation || 0)),
      ),
      button(
        'Preview chase and attack',
        () => location.assign('/?preview=maw&resident=' + slot),
        'subtle',
      ),
    )
    const auto = node('details', null, 'options')
    auto.append(
      node('summary', 'Automatic extinction · ' + (a?.auto ? 'Armed' : 'Off')),
      node(
        'p',
        !active
          ? 'Requires three complete proposals and approval of one business with its resources.'
          : !a
            ? 'Begin an assessment under Business plans.'
            : s.blocked
              ? 'On hold during a blocker.'
              : 'Current stage · ' + s.levels[a.level],
      ),
      node(
        'p',
        'Automatic enforcement is optional at the critical warning. It requires a further review period without progress ending in six identical empty planning or reflection actions in a row.',
      ),
      button(
        'View business plans',
        () => {
          business.open = true
          business.scrollIntoView({ block: 'start' })
        },
        'subtle',
      ),
    )
    maw.append(auto)
    const manual = node('details', null, 'options')
    manual.append(node('summary', 'Manual extinction'))
    maw.append(manual)
    if (!w.name || w.hunt)
      manual.append(
        node(
          'p',
          w.hunt
            ? 'Hunt already scheduled.'
            : 'Available after initial naming.',
        ),
      )
    else {
      const input = node('input'),
        label = node('label', 'Type ' + w.name + ' exactly to confirm.')
      input.autocomplete = 'off'
      input.spellcheck = false
      input.autocapitalize = 'none'
      input.placeholder = w.name
      label.append(input)
      const fire = button('Release the Maw on ' + founderLabel, () => {
        if (input.value !== w.name || busy) return
        fire.disabled = true
        act(
          'assessment',
          {
            life: w.id,
            seq: w.seq,
            mode: 'manual',
            confirmed: true,
            confirmName: input.value,
          },
          'Hunt scheduled. Watch live or cancel before the chase starts.',
        ).finally(() => {
          input.value = ''
          fire.disabled = true
        })
      })
      fire.disabled = true
      fire.style.background = '#792a20'
      fire.style.color = '#fff'
      fire.style.opacity = '0.45'
      input.oninput = () => {
        fire.disabled = input.value !== w.name
        fire.style.opacity = fire.disabled ? '0.45' : '1'
      }
      manual.append(
        node(
          'p',
          'This bypasses commercial reviews and quota holds. After a 45-second countdown the Maw will kill ' +
            founderLabel +
            '. Their history and work stay archived. A new inhabitant takes their place.',
        ),
        label,
        fire,
      )
    }
    business.append(
      node(
        'p',
        'Generation ' +
          (1 + (w.generation || 0)) +
          ' · ' +
          w.count +
          ' decisions · ' +
          Math.ceil(w.budget.used) +
          ' neurons including holds',
      ),
    )
    if (!active)
      business.append(
        node(
          'p',
          'Assessment starts after approval of a business and its resources.',
        ),
      )
    if (w.hunt) {
      const time = node('p')
      const stop = button('Cancel before the chase starts', () =>
        act(
          'assessment',
          {
            life: w.id,
            seq: w.seq,
            mode: 'cancel',
            note: 'Creator intervened before the chase. Assessment on hold.',
          },
          'Hunt cancelled.',
        ),
      )
      const offset = w.serverTime - Date.now()
      function tick() {
        if (!time.isConnected) return
        const now = Date.now() + offset,
          left = Math.ceil((w.hunt.start - now) / 1000)
        stop.hidden = left <= 0
        time.textContent =
          left > 0
            ? 'Chase starts in ' + left + ' seconds'
            : now < w.hunt.end
              ? 'Hunt underway'
              : 'Hunt ended. Refresh to check succession.'
        if (now < w.hunt.end) setTimeout(tick, 500)
      }
      maw.prepend(
        time,
        button('Watch the hunt', () => location.assign('/?resident=' + slot)),
        stop,
      )
      tick()
    } else if (active) {
      const note = node('textarea')
      note.placeholder = 'Evidence, blocker or milestone and what must change'
      const hours = node('input')
      hours.type = 'number'
      hours.min = 24
      hours.max = 2160
      hours.value = 72
      const submit = (mode, auto = false) => {
        if (note.value.trim().length < 12)
          return alert('Describe the evidence and next step.')
        if (
          mode === 'release' &&
          prompt(
            'This will permanently kill ' +
              w.name +
              ' in MyMainframe. Enter the name to confirm.',
          ) !== w.name
        )
          return
        if (
          mode === 'warn' &&
          !confirm(
            'I checked deliverables, demand, effort, quality, learning and spending. Sustained neglect is documented and no external blocker applies.' +
              (auto
                ? ' Automatic death requires a further full period without progress ending in six identical empty planning or reflection actions in a row.'
                : ''),
          )
        )
          return
        if (
          mode === 'start' &&
          !confirm(
            'All agreed resources are available. Start a fair review window?',
          )
        )
          return
        act(
          'assessment',
          {
            life: w.id,
            seq: w.seq,
            note: note.value,
            mode,
            ready: true,
            confirmed: true,
            auto,
            hours: Number(hours.value),
          },
          'Assessment saved.',
        )
      }
      if (a)
        business.append(
          node('p', a.note),
          node(
            'p',
            Math.floor(a.active / 60000) +
              ' active minutes of ' +
              a.period / 60000 +
              ' · ' +
              a.turns +
              ' decisions' +
              (a.progress ? ' · evidence awaiting review' : ''),
          ),
        )
      business.append(note)
      if (!a)
        business.append(
          node('p', 'Active hours per review window · 24 to 2160'),
          hours,
          button('Begin assessment', () => submit('start')),
        )
      else {
        business.append(
          button(a.blocked ? 'Resolve blocker' : 'Record blocker', () =>
            submit(a.blocked ? 'resume' : 'block'),
          ),
          button('Recognise progress', () => submit('progress')),
        )
        if (
          !s.blocked &&
          a.active >= a.period &&
          a.turns >= 6 &&
          a.level <= 3
        ) {
          business.append(
            button(
              a.level === 3
                ? 'Renew critical review without automation'
                : 'Issue next warning',
              () => submit('warn'),
            ),
          )
          if (a.level === 2)
            business.append(
              button('Critical warning with automatic enforcement', () =>
                submit('warn', true),
              ),
            )
        }
        if (s.ready)
          business.append(button('Release the Maw', () => submit('release')))
      }
      if (s.blocked)
        business.append(
          node(
            'p',
            'Assessment held for resources, provider, pause or owner review.',
          ),
        )
    }

    for (const death of w.scars || [])
      business.append(
        button(
          'Download archived state · ' + (death.name || death.id),
          async () => {
            const data = await call('archivedState', { life: death.id })
            if (data?.id === death.id)
              download(
                new Blob([JSON.stringify(data)], { type: 'application/json' }),
                'Glade-private-' + death.id + '.json',
              )
          },
          'subtle',
        ),
      )
    if (active && !w.hunt) {
      if (a?.rewardDue)
        for (const module of ['calculator', 'blueprint', 'synth'].filter(
          (x) => !w.tools.includes(x),
        ))
          business.append(
            button('Award ' + module, () =>
              act(
                'reward',
                { life: w.id, module },
                'Reward placed in the world.',
              ),
            ),
          )
      const finance = node('details', null, 'options'),
        charge = node('input'),
        secret = node('input'),
        cost = node('input'),
        ref = node('input')
      charge.placeholder = 'Stripe charge ID'
      secret.type = 'password'
      secret.autocomplete = 'off'
      secret.placeholder = 'One-time read-only restricted key'
      cost.type = 'number'
      cost.placeholder = 'Actual cost in pence'
      ref.placeholder = 'Unique invoice reference'
      finance.append(
        node('summary', 'Business ledger'),
        node(
          'p',
          'GBP only. Set charge metadata glade_life to ' +
            w.id +
            '. Use a restricted read-only Stripe key. Recheck each charge after refunds or disputes. No money moves here.',
        ),
        charge,
        secret,
        button('Verify charge', () => {
          const k = secret.value
          secret.value = ''
          act(
            'receipt',
            { life: w.id, charge: charge.value.trim(), secret: k },
            'Charge reconciled.',
          )
        }),
        cost,
        ref,
        button('Record incurred cost', () => {
          if (confirm('Record this expense permanently?'))
            act(
              'cost',
              { life: w.id, pence: Number(cost.value), reference: ref.value },
              'Cost recorded.',
            )
        }),
      )
      business.append(finance)
    }
    body.append(business)
    function picker(parent, request) {
      const help = {
        calculator: 'Enables a calculator for numeric expressions.',
        notebook:
          'Lets the resident write a diary page or create something during another activity.',
        poetry: 'Counts the words on each line of a poem.',
        synth: 'Transposes notes in a composition.',
        blueprint: 'Finds measurements in design notes.',
        sculpture: 'Mirrors a 3D design.',
      }
      const pick = node('select')
      pick.setAttribute('aria-label', 'Choose an addition')
      const placeholder = node('option', 'Choose an addition…')
      placeholder.value = ''
      pick.append(placeholder)
      for (const mod of s.modules) {
        const o = node(
          'option',
          mod[0].toUpperCase() +
            mod.slice(1) +
            (s.tools.includes(mod) ? ' · already enabled' : ''),
        )
        o.value = mod
        o.disabled = s.tools.includes(mod)
        pick.append(o)
      }
      const desc = node('p', '', 'muted')
      const review = button('Review', () => {
        const mod = pick.value
        if (!mod) return
        const msg =
          (request ? 'Approve “' + request.title + '” and add ' : 'Add ') +
          mod +
          ' for ' +
          founderLabel +
          '?'
        if (!window.confirm(msg + '\n\n' + desc.textContent)) return
        if (request)
          act(
            'resolve',
            { id: request.id, approve: true, module: mod },
            'Approved and added ' + mod + '.',
          )
        else
          act(
            'install',
            { module: mod },
            'Added ' + mod + ' for ' + founderLabel + '.',
          )
      })
      const change = () => {
        const mod = pick.value
        desc.textContent = mod
          ? help[mod] ||
            'Places a ' + mod + ' on a free plot in the shared world.'
          : ''
        review.hidden = !mod
        review.textContent =
          (request ? 'Approve and add ' : 'Add ') + mod + ' for ' + founderLabel
      }
      pick.onchange = change
      change()
      parent.append(pick, desc, review)
    }
    optional.append(
      node(
        'p',
        'These are optional extras you can give ' +
          founderLabel +
          ' even if they haven’t asked. You’ll confirm before anything changes.',
        'muted',
      ),
    )
    picker(optional)
    const ideas = node('details', null, 'options')
    const input = node('input')
    input.placeholder = 'Your idea for ' + founderLabel
    input.maxLength = 160
    ideas.append(
      node('summary', 'Your private ideas'),
      node(
        'p',
        'Only you can see these. Saving an idea does not install anything.',
        'muted',
      ),
      input,
      button(
        'Save my idea',
        () => act('request', { text: input.value }, 'Idea saved.'),
        'subtle',
      ),
    )
    const tools = node('details', null, 'options')
    tools.append(node('summary', 'Manage tools for ' + founderLabel))
    if (s.webAccess) {
      const grant = node('details', null, 'options'),
        token = node('input')
      token.type = 'password'
      token.autocomplete = 'off'
      token.placeholder = 'Tavily API key'
      token.spellcheck = false
      token.autocapitalize = 'none'
      grant.append(
        node(
          'summary',
          'World search · ' + (s.webAccess.enabled ? 'Key saved' : 'Off'),
        ),
        node(
          'p',
          'One Tavily key covers both residents and successors. Saved sources come first. ' +
            s.webAccess.used +
            ' of ' +
            s.webAccess.cap +
            ' requests today for ' +
            founderLabel +
            '. Shared this month · ' +
            s.webAccess.monthUsed +
            ' / 300. Use a free account with billing off. Saving does not test the key.',
        ),
      )
      if (s.webAccess.enabled)
        grant.append(
          button('Disconnect world search', () =>
            act(
              'webGrant',
              { revoke: true, world: true },
              'Search key removed.',
            ),
          ),
        )
      else
        grant.append(
          token,
          button('Connect both residents', () => {
            if (!/^tvly-[A-Za-z0-9_-]{16,160}$/.test(token.value.trim())) {
              token.value = ''
              alert('Check the Tavily key.')
              return
            }
            if (
              !confirm(
                'I confirm this is a free account with paid usage disabled. Enable read-only searches for both residents and their successors?',
              )
            )
              return
            const value = token.value.trim()
            token.value = ''
            act(
              'webGrant',
              { token: value, freeOnly: true, world: true },
              'World search key saved.',
            )
          }),
        )
      body.append(grant)
      grant.open = true
    }
    for (const ref of s.libraries || [])
      tools.append(
        button(
          'Remove library #' + ref,
          () => act('removeLibrary', { ref }, 'Removed from future imports.'),
          'subtle',
        ),
      )
    for (const mod of s.tools)
      tools.append(
        button(
          'Disable ' + mod,
          () => {
            if (confirm('Disable ' + mod + ' for ' + founderLabel + '?'))
              act('disable', { module: mod }, 'Disabled ' + mod + '.')
          },
          'subtle',
        ),
      )
    tools.append(
      button(
        'Test research and calculator',
        async (e) => {
          const btn = e.currentTarget
          btn.disabled = true
          try {
            const d = await call('diagnostics')
            note.textContent =
              'Calculator · ' +
              d.test.output.join(' · ') +
              ' · Research · ' +
              (d.source.error || d.source.map((x) => x.title).join(', '))
          } catch (err) {
            note.textContent = err.message
          }
          btn.disabled = false
          note.hidden = false
          note.scrollIntoView({ block: 'center' })
        },
        'subtle',
      ),
    )
    const pending = s.requests.filter((x) => x.status === 'pending')

    for (const item of pending) {
      const card = node('article')
      card.append(
        node(
          'small',
          (item.by === 'creator' ? 'Your idea' : 'Review for ' + founderLabel) +
            ' · #' +
            item.id,
        ),
        node('p', item.title),
      )
      card.append(node('small', item.category || 'expansion'))
      if (item.by === 'inhabitant')
        card.append(
          node('p', 'Benefit · ' + (item.benefit || 'Unspecified')),
          node(
            'p',
            'Cost · ' +
              (item.cost || 'Unspecified') +
              ' · No spending permitted',
          ),
        )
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
      if (item.toolRef) {
        const review = button(
          'Inspect tested library #' + item.toolRef,
          async () => {
            try {
              const data = await call('inspectLibrary', { id: item.id }, s.slot)
              const view = node('div')
              view.append(
                node(
                  'p',
                  'Only lib.js becomes available to this resident in isolated JavaScript. No account, network or infrastructure access. Tests are resident-authored.',
                ),
              )
              for (const [path, code] of Object.entries(data.files))
                view.append(node('small', path), node('pre', code))
              view.append(
                node('p', data.result.checks + ' reported checks'),
                button('Allow sandbox import', () => {
                  if (
                    confirm(
                      'Allow ' + founderLabel + ' to reuse this exact lib.js?',
                    )
                  )
                    act(
                      'approveLibrary',
                      { id: item.id, ref: item.toolRef },
                      'Library available.',
                    )
                }),
              )
              review.replaceWith(view)
            } catch (e) {
              review.textContent = e.message
            }
          },
        )
        card.append(review)
      } else if (
        ![
          'account',
          'api',
          'hosting',
          'compute',
          'infrastructure',
          'storage',
        ].includes(item.category)
      )
        picker(card, item)
      card.append(
        button(
          'Decline',
          () => act('resolve', { id: item.id, approve: false }, 'Declined.'),
          'subtle',
        ),
      )
      ;(item.by === 'creator' ? ideas : body).append(card)
    }
    const journal = node('details', null, 'options'),
      stats = s.study || { notes: 0, sources: 0, reused: 0 }
    journal.append(
      node('summary', founderLabel + ' · Research notebook'),
      node(
        'p',
        stats.notes +
          ' entries · ' +
          stats.sources +
          ' unique sources · ' +
          stats.reused +
          ' investigations with no new sources',
      ),
    )
    const search = node('input'),
      list = node('div')
    search.placeholder = 'Find a topic, source or finding'
    let before, term
    const target = slot
    const load = async (reset) => {
      if (reset) {
        list.replaceChildren()
        before = null
        term = search.value
      }
      go.disabled = more.disabled = true
      try {
        const result = await call('notebook', { before, search: term }, target)
        for (const n of result.notes) {
          const item = node('details', null, 'details')
          item.append(
            node('summary', '#' + n.id + ' · ' + n.topic),
            node('small', when(n.at)),
            node(
              'p',
              (n.cached ? 'Reused saved evidence' : n.service) +
                ' · ' +
                n.fresh +
                ' new sources',
            ),
          )
          for (const line of [
            n.finding &&
              (n.interpretation ? 'Finding · ' : 'Reflection or finding · ') +
                n.finding,
            n.document &&
              'PDF · characters ' +
                n.document.offset +
                ' to ' +
                (n.document.next ||
                  Math.min(n.document.length, n.document.offset + 8000)) +
                ' of ' +
                n.document.length,
            n.gap && 'Open question · ' + n.gap,
            ...(n.questions || []),
            n.project && 'Project · ' + n.project,
            n.related.length && 'Related · #' + n.related.join(', #'),
            n.reason,
          ])
            if (line) item.append(node('p', line))
          for (const a of n.articles || [])
            item.append(
              node('strong', a.title),
              node('p', a.excerpt),
              node('small', a.url),
            )
          list.append(item)
        }
        before = result.before
        more.hidden = !before
        if (!list.children.length)
          list.append(
            node(
              'p',
              before
                ? 'No match here. Try older entries.'
                : 'No matching entries.',
            ),
          )
      } catch (err) {
        list.append(node('p', err.message))
      } finally {
        go.disabled = more.disabled = false
      }
    }
    const go = button('Search notebook', () => load(true)),
      more = button('Search older entries', () => load(false), 'subtle')
    more.hidden = true
    journal.append(search, go, list, more)
    journal.ontoggle = () => {
      if (journal.open && !list.children.length) load(true)
    }
    const letters = node('details', null, 'options'),
      msg = node('input')
    letters.append(
      node('summary', founderLabel + ' · Private letters'),
      node(
        'p',
        'Recent correspondence. All letters stay in the private archive. Never send passwords or access keys.',
      ),
    )
    for (const m of s.mail)
      letters.append(
        node(
          'small',
          (m.from === 'creator' ? 'You' : founderLabel) + ' · ' + when(m.at),
        ),
        node('p', m.text),
      )
    msg.maxLength = 450
    msg.placeholder = 'Write to ' + founderLabel
    letters.append(
      msg,
      button('Send privately', () => {
        if (
          msg.value.trim() &&
          confirm('Send this letter to ' + founderLabel + '?')
        )
          act('reply', { text: msg.value }, 'Saved for their next decision.')
      }),
    )
    body.append(journal, letters, optional, ideas, profile, tools)
    const bar = node('p', '', 'muted')
    body.append(
      node('h3', founderLabel + ' · backups and clock'),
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
              for (const e of result.creations) {
                list.append(
                  node('small', e.work.share ? 'Public' : 'Private'),
                  workCard(e, 'Creations'),
                )
                if (
                  e.kind === 'develop' &&
                  e.work.share &&
                  e.work.content?.result?.status === 'ran' &&
                  e.work.content.result.pages?.length
                ) {
                  const live = result.hosted.includes(e.id)
                  const url = location.origin + '/sites/' + slot + '/' + e.id
                  if (live) {
                    const link = node('a', 'Open hosted site')
                    link.href = url
                    link.target = '_blank'
                    link.rel = 'noopener noreferrer'
                    list.append(link)
                  }
                  list.append(
                    button(
                      live ? 'Withdraw site' : 'Publish this version',
                      async () => {
                        if (
                          !confirm(
                            (live ? 'Withdraw' : 'Make publicly available') +
                              ' this exact version at ' +
                              url +
                              '? Source history will remain.',
                          )
                        )
                          return
                        try {
                          await call('publishSite', {
                            life: result.life,
                            ref: e.id,
                            publish: !live,
                          })
                          await dashboard(
                            live ? 'Site withdrawn.' : 'Published at ' + url,
                          )
                        } catch {
                          alert(
                            'Release could not be confirmed. Reopen saved creations to check.',
                          )
                        }
                      },
                    ),
                  )
                }
              }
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
