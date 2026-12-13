import { pendingName, displayFounder } from './founder.mjs'
import { website } from './site.mjs'
import { viewer, paint, galleryModel } from './view.mjs'
import { labels, stations } from '../src/places.mjs'
import { creator } from './creator.mjs'
const $ = (id) => document.getElementById(id)
const glyphs = {
  camera:
    'M4 6h4l2-3h4l2 3h4a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2M16 13a4 4 0 1 0-8 0 4 4 0 0 0 8 0',
  map: 'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16',
  down: 'M6 9l6 6 6-6',
  x: 'M5 5l14 14M5 19 19 5',
  wide: 'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5',
  frame:
    'M6 6V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v2M6 18v2a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-2M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  sun: 'M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  moon: 'M20 15.4A9 9 0 0 1 8.6 4a9 9 0 1 0 11.4 11.4Z',
}
function icon(el, id) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
    p = document.createElementNS(svg.namespaceURI, 'path')
  for (let [k, v] of Object.entries({
    viewBox: '0 0 24 24',
    width: id === 'down' ? 16 : 21,
    height: id === 'down' ? 16 : 21,
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': 1.85,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  }))
    svg.setAttribute(k, v)
  p.setAttribute('d', glyphs[id])
  svg.append(p)
  el.replaceChildren(svg)
}
document
  .querySelectorAll('[data-icon]')
  .forEach((el) => icon(el, el.dataset.icon))
const slot =
  new URLSearchParams(location.search).get('resident') === '2' ? 2 : 1
const stage = $('stage'),
  canvas = $('view'),
  panel = $('panel'),
  body = $('body'),
  menu = $('menu')
let replay,
  replayTimer,
  world,
  render,
  offset = 0,
  noticeTimer,
  lastFetch = 0,
  cleaners = [],
  latest = 0,
  audio
const desc = {
  note: 'Writing research notes',
  letter: 'Writing a letter',
  lookup: 'Reviewing research',
  develop: 'Developing software',
  message: 'Sending a message',
  plan: 'Business planning',
  reflect: 'Reflecting',
  visit: 'Reading online',
  search: 'Searching',
  observe: 'Observing',
  walk: 'Walk',
  run: 'Run',
  sleep: 'Sleeping',
  sit: 'Sitting',
  diary: 'Writing a diary entry',
  reflection: 'Reflecting',
  art: 'Drawing',
  write: 'Writing',
  music: 'Composing music',
  model: 'Sculpting',
  request: 'Requesting a capability',
  research: 'Researching',
  invention: 'Designing an invention',
  code: 'Programming',
  style: 'Changing appearance',
  place: 'Decorating',
  move_object: 'Moving a furnishing',
  fulfil: 'Private draft saved',
  recall: 'Retrieving evidence',
  rename: 'Choosing a name',
  expansion: 'New addition',
}
const where = (s) =>
  labels[s] || world?.objects.find((o) => o.site === s)?.kind || s
const when = (t) =>
  new Date(t).toLocaleString('en-GB', {
    timeZone: 'Europe/London',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
function node(type, txt, cls) {
  const el = document.createElement(type)
  if (txt != null) el.textContent = txt
  if (cls) el.className = cls
  return el
}
function button(label, fn, cls) {
  const b = node('button', label, cls)
  b.onclick = fn
  return b
}
function notice(t) {
  $('notice').textContent = t
  $('notice').hidden = false
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => ($('notice').hidden = true), 4500)
}
function clear() {
  for (let f of cleaners) f()
  cleaners = []
  body.replaceChildren()
}
function open(t) {
  clear()
  $('heading').textContent = t
  menu.hidden = true
  if (!panel.open) panel.showModal()
  panel.scrollTop = 0
}
panel.onclose = clear
$('close').onclick = () => panel.close()
panel.onclick = (e) => {
  if (e.target === panel && e.clientX < panel.getBoundingClientRect().left)
    panel.close()
}
function setMode(m, site) {
  render?.set(m, site)
  $('mode').textContent = m === 'Visit' ? where(site) : m
  menu.hidden = true
}
function select(name, items) {
  if (!menu.hidden && menu.dataset.name === name) {
    menu.hidden = true
    return
  }
  menu.dataset.name = name
  menu.hidden = false
  menu.replaceChildren(...items.map(([label, fn]) => button(label, fn)))
}
$('camera').onclick = () =>
  select(
    'camera',
    ['Follow', 'Portrait', 'Cinema', 'Overhead', 'World'].map((m) => [
      m,
      () => setMode(m),
    ]),
  )
$('places').onclick = () => {
  if (world)
    select('world', [
      [displayFounder(world, world.other), () => setMode('Follow')],
      ...stations(world).map((s) => [where(s), () => setMode('Visit', s)]),
    ])
}
canvas.addEventListener('pointerdown', () => (menu.hidden = true))
function inspect(o) {
  open(o.label)
  body.append(
    node('p', o.what),
    button('View ' + where(o.site), () => {
      panel.close()
      setMode('Visit', o.site)
    }),
    button(
      'Follow ' + displayFounder(world, world.other),
      () => {
        panel.close()
        setMode('Follow')
      },
      'subtle',
    ),
  )
  if (o.site === 'studio')
    body.append(button('View drawings', () => archive('Drawings'), 'subtle'))
  else if (['lab', 'music', 'library'].includes(o.site))
    body.append(
      button('Browse creations', () => archive('Creations'), 'subtle'),
    )
}
function quiet(v) {
  stage.classList.toggle('quiet', v)
  $('show').hidden = !v
  menu.hidden = true
}
$('wide').onclick = () => quiet(true)
$('show').onclick = () => quiet(false)
function vertical(v) {
  quiet(v)
  $('show').hidden = true
  $('capture').hidden = !v
  stage.classList.toggle('vertical', v)
  render?.vertical(v)
}
$('portrait').onclick = () => vertical(true)
$('leave').onclick = () => vertical(false)
function download(blob, name) {
  const a = node('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
$('record').onclick = () => {
  if (!window.MediaRecorder || !canvas.captureStream) {
    notice('Use your phone’s screen recorder in this view.')
    return
  }
  try {
    const stream = canvas.captureStream(24),
      type = ['video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) =>
        MediaRecorder.isTypeSupported(t),
      )
    const r = new MediaRecorder(stream, type ? { mimeType: type } : {}),
      data = []
    r.ondataavailable = (e) => {
      if (e.data.size) data.push(e.data)
    }
    r.onstop = () => {
      download(
        new Blob(data, { type: r.mimeType }),
        'MyMainframe-' +
          Date.now() +
          (r.mimeType.includes('mp4') ? '.mp4' : '.webm'),
      )
      stream.getTracks().forEach((t) => t.stop())
      $('record').disabled = $('leave').disabled = false
      $('record').textContent = 'Record 12s'
    }
    r.start()
    $('record').disabled = $('leave').disabled = true
    $('record').textContent = 'Recording…'
    setTimeout(() => {
      if (r.state === 'recording') r.stop()
    }, 12000)
  } catch {
    notice('Recording unavailable here. Use screen recording in vertical mode.')
  }
}
function returnLive() {
  replay = null
  clearTimeout(replayTimer)
  if (world) render?.change(world)
  $('signal').style.cursor = ''
  $('signal').removeAttribute('role')
  $('signal').removeAttribute('tabindex')
  clock()
}
function watchRoute(e) {
  if (!world || !render || !e.activity?.travel) return
  panel.close()
  setMode('Follow')
  clearTimeout(replayTimer)
  replay = e
  const start = Date.now()
  render.change({
    ...world,
    serverTime: start,
    site: e.site,
    activity: { ...e.activity, start },
  })
  $('signal').setAttribute('role', 'button')
  $('signal').setAttribute('tabindex', '0')
  $('signal').style.cursor = 'pointer'
  replayTimer = setTimeout(returnLive, e.activity.travel + 900)
  clock()
}
$('signal').onclick = () => {
  if (replay) returnLive()
}
$('signal').onkeydown = (e) => {
  if (replay && e.key === 'Enter') returnLive()
}
function clock() {
  let at = Date.now() + offset
  $('time').textContent = new Date(at).toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/London',
  })
  if (!world) return
  const h = new Date(at).getUTCHours(),
    glyph = h < 6 || h > 18 ? 'moon' : 'sun',
    cel = $('clock').firstElementChild
  if (cel.dataset.icon !== glyph) {
    cel.dataset.icon = glyph
    icon(cel, glyph)
  }
  if (replay) {
    $('signal').textContent = 'Replay · Exit'
    $('signal').classList.remove('online')
    $('day').textContent = 'Route #' + replay.id
    $('activity').textContent = where(replay.from) + ' → ' + where(replay.site)
    return
  }
  const act = world.activity,
    ok = Date.now() - lastFetch < 60000 && !world.paused
  $('signal').textContent = ok ? 'Live' : world.paused ? 'Paused' : 'Last seen'
  $('signal').classList.toggle('online', ok)
  $('day').textContent = 'Day ' + (1 + Math.floor((at - world.born) / 86400000))
  if (world.wait) {
    $('activity').textContent = 'Waiting for ' + world.wait
    return
  }
  let what = desc[act?.kind] || 'Awaiting a decision'
  if (act && at < act.start + act.travel)
    what = act.kind === 'run' ? 'Running to' : 'Walking to'
  else if (['walk', 'run'].includes(act?.kind)) what = 'At'
  const label = where(world.site)
  if (
    world.research &&
    !world.issue &&
    !world.paused &&
    at >= act.start + act.travel
  ) {
    $('activity').textContent =
      (world.research.reused ? 'Revisiting · ' : 'Researching · ') +
      world.research.topic
    return
  }
  if (world.issue === 'quota' && !world.paused) {
    $('activity').textContent =
      'AI on hold · ' +
      (world.due > at
        ? 'Next check ' +
          new Date(world.due).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })
        : 'Waiting for Cloudflare')
    return
  }
  if (world.issue || world.paused)
    what = world.paused
      ? 'Clock paused'
      : world.issue === 'daily_reserve'
        ? 'Waiting for today’s budget to reset'
        : 'Waiting to retry'
  $('activity').textContent =
    what +
    ' ' +
    (['Observing', 'At', 'Walking to', 'Running to'].includes(what)
      ? 'the ' + label.toLowerCase()
      : ' · ' + label)
}
function about() {
  open('Headquarters')
  body.append(
    node(
      'p',
      'Two independent founders choose what to sell and how to reach paying customers. Each must present three proposals supported by evidence. The creator reviews each business and its resources together.',
    ),
  )
  if (world) {
    const info = node('div', null, 'details')
    info.append(
      node(
        'small',
        pendingName(world, world.other)
          ? 'Distinct name pending'
          : 'Chosen identity',
      ),
      node('h3', displayFounder(world, world.other)),
      node(
        'p',
        pendingName(world, world.other)
          ? 'The earlier name was already taken. The founder will choose another.'
          : world.identity,
      ),
      node('small', 'Commercial objective'),
      node(
        'p',
        world.operating
          ? 'Deliver the approved venture and earn verified revenue.'
          : 'Develop three viable offers and establish demand.',
      ),
      node('small', 'Last goal written by the resident'),
      node('p', world.goal),
    )
    body.append(
      info,
      node(
        'p',
        'MyMainframe' +
          ' · London time\nBorn ' +
          when(world.born) +
          '\n' +
          world.count +
          ' decisions · ' +
          world.budget.used.toFixed(1) +
          ' neurons including holds',
      ),
    )
    if (world.issue)
      body.append(
        node('p', 'Clock status · ' + world.issue.replaceAll('_', ' ')),
      )
  }
  body.append(
    node(
      'p',
      'Drag to orbit and pinch to zoom. Tap a furnishing for a closer look. The animated poses interpret real decisions. Only work the inhabitant chooses to share appears here.',
      'muted',
    ),
    button('Browser opinions', opinions),
    button('Life history', () => archive('Life')),
    button('Creator console', admin, 'subtle'),
  )
}
$('brand').onclick = $('clock').onclick = about
function play(notes, voice = 'triangle') {
  audio?.close()
  audio = new AudioContext()
  let t = audio.currentTime + 0.1
  for (const [n, b] of notes) {
    const o = audio.createOscillator(),
      g = audio.createGain()
    o.type = voice
    o.frequency.value = 440 * 2 ** ((n - 69) / 12)
    const duration = b * 0.43
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.23, t + 0.016)
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration + 0.18)
    o.connect(g)
    g.connect(audio.destination)
    o.start(t)
    o.stop(t + duration + 0.2)
    t += duration
  }
}
function card(e, tab) {
  const a = node('article'),
    work = e.work
  a.append(node('time', when(e.at) + ' · #' + e.id))
  if (tab === 'Life' || tab === 'Research') {
    if (e.death)
      a.append(
        node('h3', e.death.name + ' was killed by the Maw'),
        node(
          'p',
          'Generation ' +
            (e.death.generation + 1) +
            ' · ' +
            where(e.death.site) +
            (e.death.manual ? ' · Creator override' : ' · Commercial review'),
        ),
      )
    if (e.kind === 'owner_hunt') {
      a.append(
        node(
          'h3',
          e.mode === 'manual'
            ? 'The creator released the Maw'
            : 'The creator cancelled the hunt',
        ),
      )
      return a
    }
    if (e.kind === 'assessment')
      a.append(
        node(
          'p',
          'Commercial review · ' +
            ['Dormant', 'Warning', 'Approaching', 'Critical danger'][e.level],
        ),
      )
    if (e.message) a.append(node('p', e.message))
    a.append(
      node(
        'h3',
        (desc[e.kind] || e.kind) + (e.site ? ' · ' + where(e.site) : ''),
      ),
    )
    if (e.research) {
      const r = e.research
      const block = node('div', null, 'studyCard')
      block.append(node('strong', r.topic))
      const line = [
        r.reused
          ? 'Reused saved research'
          : e.kind === 'visit'
            ? 'Read a page'
            : 'Searched online',
      ]
      if (r.engine && !r.reused)
        line.push(r.engine === 'kitesurf' ? 'Kitesurf' : 'Chromium')
      if (Number.isInteger(r.newSources))
        line.push(
          r.newSources === 0
            ? 'No new sources'
            : r.newSources + ' new source' + (r.newSources === 1 ? '' : 's'),
        )
      block.append(node('small', line.join(' · ')))
      for (const src of r.sources) {
        const link = node(
          src.url ? 'a' : 'p',
          src.title + (src.url ? ' ↗' : ''),
        )
        if (src.url) {
          link.href = src.url
          link.target = '_blank'
          link.rel = 'noopener noreferrer'
        }
        block.append(link)
      }
      if (r.reused && r.previous)
        block.append(
          button(
            'Earlier search #' + r.previous,
            () => archive('Life', r.previous),
            'subtle',
          ),
        )
      a.append(block)
    }
    if (e.name) a.append(node('p', e.name + ' · ' + e.identity))
    if (e.reflection)
      a.append(node('strong', 'Reflection'), node('p', e.reflection))
    if (e.browserOpinion)
      a.append(
        node('strong', 'Browser choice · ' + e.browserOpinion.choice),
        node('p', e.browserOpinion.why),
      )
    if (e.goal) a.append(node('p', e.goal))
    if (e.look)
      a.append(
        node(
          'p',
          Object.entries(e.look)
            .map(([k, v]) => k + ' ' + v)
            .join(' · '),
        ),
      )
    if (e.activity?.travel > 0)
      a.append(
        button('Replay route from ' + where(e.from), () => watchRoute(e)),
        node(
          'p',
          'Reconstructed from the recorded route and duration in the current world.',
          'muted',
        ),
      )
    if (e.pages)
      for (const p of e.pages)
        a.append(
          button(
            p.title,
            () => archive(p.kind === 'diary' ? 'Diary' : 'Creations', e.id),
            'subtle',
          ),
        )
    if (e.module) a.append(node('p', e.module))
    if (e.sources && !e.research)
      for (const src of e.sources) {
        const link = node('a', src.title + ' ↗')
        link.href = src.url
        link.target = '_blank'
        link.rel = 'noreferrer'
        a.append(link)
      }
    if (work)
      a.append(
        button(
          work.title,
          () => archive(e.kind === 'diary' ? 'Diary' : 'Creations', e.id),
          'subtle',
        ),
      )
    return a
  }
  if (!work) return a
  const x = work.content
  a.append(node('h3', work.title))
  if (work.recoveredFrom)
    a.append(
      node(
        'p',
        'Written at #' +
          work.recoveredFrom +
          ' · ' +
          when(work.authoredAt) +
          '. The original JavaScript was recovered and run unchanged after a tool error.',
        'muted',
      ),
    )
  if (
    ['write', 'invention', 'diary'].includes(e.kind) &&
    typeof x === 'string' &&
    'speechSynthesis' in window
  ) {
    const speak = button('Read aloud', () => {
      const api = window.speechSynthesis
      if (speak.textContent === 'Stop reading') {
        api.cancel()
        speak.textContent = 'Read aloud'
        return
      }
      const v = api
        .getVoices()
        .find((v) => v.localService && /^en[-_]/i.test(v.lang))
      if (!v) {
        speak.textContent = 'No local English voice available'
        return
      }
      const line = new SpeechSynthesisUtterance(x)
      line.voice = v
      line.lang = v.lang
      line.onend = () => (speak.textContent = 'Read aloud')
      line.onerror = () => (speak.textContent = 'Read aloud')
      api.cancel()
      api.speak(line)
      speak.textContent = 'Stop reading'
    })
    a.append(speak)
    cleaners.push(() => speechSynthesis.cancel())
  }
  if (work.event)
    a.append(
      node(
        'p',
        (work.contextual ? 'Context at writing · #' : 'Reflecting on event #') +
          work.event,
        'muted',
      ),
    )
  if (e.kind !== 'diary')
    a.append(
      node(
        'small',
        [e.kind, work.project, work.done ? 'Complete' : 'In progress']
          .filter(Boolean)
          .join(' · '),
      ),
    )
  if (e.kind === 'art') {
    const c = node('canvas')
    c.width = c.height = 720
    paint(c, x)
    a.append(
      c,
      button('Save drawing', () =>
        c.toBlob((b) => download(b, 'MyMainframe-' + e.id + '.png')),
      ),
    )
  } else if (e.kind === 'model') {
    const c = node('canvas')
    c.hidden = true
    a.append(
      c,
      button('View in 3D', (ev) => {
        c.hidden = false
        cleaners.push(galleryModel(c, x, work.motion))
        ev.target.remove()
      }),
    )
    c.width = c.height = 1
  } else if (e.kind === 'music') {
    a.append(
      button('Play ' + x.length + ' notes', () => play(x, work.voice)),
      button(
        'Stop',
        () => {
          audio?.close()
          audio = null
        },
        'subtle',
      ),
    )
  } else if (e.kind === 'develop') {
    const { result: r, files } = x
    a.append(
      node(
        'p',
        r.status === 'ran'
          ? r.checks
            ? 'Executed · ' + r.checks + ' assertions passed'
            : 'Executed in QuickJS'
          : 'Error · ' + r.error,
      ),
    )
    if (r.logs?.length)
      a.append(node('small', 'Program output'), node('pre', r.logs.join('\n')))
    const div = node('section', null, 'preview')
    const show = (i) => {
      const p = r.pages[i]
      div.style.backgroundColor = p.color
      div.replaceChildren(node('h3', p.title), node('p', p.text))
      for (const [label, n] of p.links)
        div.append(button(label, () => show(n), 'subtle'))
    }
    if (r.pages?.length)
      a.append(
        button('Preview app', () => show(0)),
        button(
          'Save offline website',
          () =>
            download(
              new Blob([website(r.pages)], { type: 'text/html' }),
              'MyMainframe-site-' + e.id + '.html',
            ),
          'subtle',
        ),
        div,
      )
    if (r.chart) {
      const plot = node('canvas')
      plot.width = 600
      plot.height = 250
      plot.style.width = '100%'
      const c = plot.getContext('2d'),
        min = Math.min(...r.chart),
        max = Math.max(...r.chart)
      c.strokeStyle = '#20615a'
      c.lineWidth = 4
      c.beginPath()
      r.chart.forEach((v, i) =>
        c.lineTo(
          8 + (584 * i) / (r.chart.length - 1),
          240 - (230 * (v - min)) / (max - min || 1),
        ),
      )
      c.stroke()
      a.append(
        plot,
        node('p', 'Range ' + min + ' to ' + max),
        node('pre', r.chart.join(', ')),
      )
    }
    a.append(
      button(
        'Export source files',
        () =>
          download(
            new Blob([JSON.stringify(files, null, 2)], {
              type: 'application/json',
            }),
            'MyMainframe-' + e.id + '.json',
          ),
        'subtle',
      ),
    )
    const filesView = node('details')
    filesView.append(node('summary', 'Project files'))
    for (const [path, code] of Object.entries(files))
      filesView.append(node('small', path), node('pre', code))
    a.append(filesView)
  } else if (e.kind === 'code')
    a.append(node('pre', x.source), node('p', 'Output\n' + x.output.join('\n')))
  else a.append(node('p', x))
  if (work.analysis) a.append(node('p', work.analysis, 'muted'))
  for (const ref of work.refs || [])
    a.append(
      button('See work #' + ref, () => archive('Creations', ref), 'subtle'),
    )
  if (e.kind !== 'art')
    a.append(
      button(
        'Save work',
        () =>
          download(
            new Blob([typeof x === 'string' ? x : JSON.stringify(x, null, 2)], {
              type: 'text/plain',
            }),
            'MyMainframe-' + e.id + '.txt',
          ),
        'subtle',
      ),
    )
  return a
}
async function history(before) {
  const r = await fetch(
    '/api/history?resident=' + slot + (before ? '&before=' + before : ''),
  )
  if (!r.ok) throw Error()
  return r.json()
}
async function archive(tab, ref) {
  open(tab)
  const input = node('input')
  input.type = 'search'
  if (tab === 'Life' && !ref)
    body.append(
      button('See research only', () => archive('Research'), 'subtle'),
    )
  if (tab === 'Research')
    body.append(
      node('p', 'Research topics and original sources', 'muted'),
      button('Back to Life', () => archive('Life'), 'subtle'),
    )
  if (tab === 'Life' && !ref && world) {
    const firsts = world.milestones || {}
    const labels = {
      diary: 'First shared diary page',
      creation: 'First shared creation',
      project: 'First completed public project',
      style: 'First new look',
      rename: 'First change of name',
      research: 'First research visit',
    }
    const ledger = node('div', null, 'details')
    ledger.append(
      node(
        'small',
        'Generation ' +
          (1 + (world.generation || 0)) +
          ' · ' +
          ['Dormant', 'Warning', 'Approaching', 'Critical danger'][
            world.danger || 0
          ],
      ),
      node(
        'p',
        (world.operating
          ? 'Approved business'
          : (world.draftCount || 0) +
            ' of 3 proposals started · ' +
            (world.readyCount || 0) +
            ' ready for review') +
          ' · ' +
          Math.ceil(world.budget.used) +
          ' neurons including holds',
      ),
      node(
        'p',
        world.balance
          ? 'Last reconciled sales £' +
              (world.balance.revenue / 100).toFixed(2) +
              ' · fees £' +
              (world.balance.fees / 100).toFixed(2) +
              ' · owner-recorded costs £' +
              (world.balance.costs / 100).toFixed(2) +
              ' · estimated net £' +
              (world.balance.profit / 100).toFixed(2) +
              ' · ' +
              world.balance.customers +
              ' identified paying customers'
          : 'No commercial receipts recorded.',
      ),
      ...(world.scars || []).map((x) =>
        node(
          'p',
          (x.name || 'Unnamed') +
            ' · killed by the Maw · ' +
            when(x.at) +
            ' · ' +
            x.decisions +
            ' decisions',
        ),
      ),
      node('small', 'Milestones'),
      node(
        'p',
        'Born ' + when(world.born) + ' · ' + world.count + ' decisions',
      ),
    )
    for (const [key, label] of Object.entries(labels)) {
      const e = firsts[key]
      if (e)
        ledger.append(
          button(
            label + ' · #' + e.id,
            () =>
              archive(
                key === 'diary'
                  ? 'Diary'
                  : ['creation', 'project'].includes(key)
                    ? 'Creations'
                    : 'Life',
                e.id,
              ),
            'subtle',
          ),
        )
    }
    body.append(ledger)
  }
  if (tab === 'Diary')
    body.append(
      node(
        'p',
        'Every diary entry is public. Each resident decides when to write. Reflections also appear in Life history.',
        'muted',
      ),
    )
  input.placeholder = 'Search ' + tab.toLowerCase()
  input.setAttribute('aria-label', input.placeholder)
  const results = node('section'),
    more = button('Earlier entries', () => loadMore()),
    message = node('p', 'Reading the archive…', 'muted')
  let entries = [],
    next = ref ? ref + 1 : null,
    done = false
  body.append(input, results, message, more)
  more.hidden = true
  function filter() {
    let q = input.value.trim().toLowerCase()
    const show = entries.filter(
      (e) =>
        (tab !== 'Drawings' || e.kind === 'art') &&
        (!ref || e.id === ref) &&
        (tab === 'Life' ||
          (tab === 'Research' && e.research) ||
          (tab !== 'Research' &&
            e.work &&
            (tab === 'Diary') === (e.kind === 'diary'))) &&
        (!q ||
          (JSON.stringify(e) + ' ' + when(e.at)).toLowerCase().includes(q)),
    )
    results.replaceChildren(...show.map((e) => card(e, tab)))
    message.hidden = show.length > 0
    message.textContent = q
      ? 'No matches on these pages.'
      : tab === 'Diary'
        ? 'No public diary entries yet.'
        : tab === 'Drawings'
          ? 'No public drawings on these pages.'
          : tab === 'Creations'
            ? 'No work has been shared here yet.'
            : 'No public events yet.'
    more.hidden = done
  }
  async function loadMore() {
    more.disabled = true
    try {
      do {
        const page = await history(next)
        for (const row of page.entries) {
          entries.push(row)
          if (tab !== 'Life' && tab !== 'Research')
            for (const page of row.pages || [])
              entries.push({
                id: row.id,
                at: row.at,
                kind: page.kind,
                work: page,
              })
        }
        next = page.before
        done = !next
      } while (ref && next && next > ref && entries.length < 300)
      filter()
    } catch {
      message.textContent = 'The archive is unavailable. Try again shortly.'
    }
    more.disabled = false
  }
  input.oninput = () => {
    ref = null
    filter()
  }
  await loadMore()
}
document
  .querySelectorAll('[data-tab]')
  .forEach(
    (b) =>
      (b.onclick = () =>
        b.dataset.tab === 'Log'
          ? location.assign('/operations')
          : b.dataset.tab === 'Watch'
            ? setMode('Follow')
            : archive(b.dataset.tab)),
  )
const requestStatus = {
  pending: 'Needs a decision',
  'approved for setup': 'Waiting for setup',
  approved: 'Added',
  declined: 'Declined',
}
function opinions() {
  open('Browser opinions')
  const area = node('section')
  body.append(area)
  const draw = () => {
    if (!world?.other) {
      area.replaceChildren(node('p', 'Reading both records…'))
      return
    }
    area.replaceChildren(
      node(
        'p',
        'The two browsers were asked to read the same page. Each resident can give an independent opinion.',
      ),
    )
    for (const p of [world, world.other].sort((a, b) => a.slot - b.slot)) {
      const x = p.browserOpinion,
        card = node('article', null, 'details')
      card.append(
        node('small', p.name),
        node(
          'h3',
          x
            ? {
                kitesurf: 'Kitesurf',
                chromium: 'Chromium',
                both: 'Both',
                undecided: 'Undecided',
              }[x.choice]
            : 'No opinion recorded',
        ),
      )
      if (x)
        card.append(node('p', x.why), node('small', when(x.at) + ' · #' + x.id))
      area.append(card)
    }
  }
  draw()
  const id = setInterval(() => {
    if (!area.isConnected || world?.other) {
      clearInterval(id)
      if (area.isConnected) draw()
    }
  }, 700)
}
function requests() {
  open('Requests')
  const list = node('section')
  body.append(list, button('Open creator console', admin, 'subtle'))
  const paintBoard = () => {
    if (!world?.other) {
      list.replaceChildren(node('p', 'Checking both residents…'))
      return
    }
    const pair = [world, world.other].sort((a, b) => a.slot - b.slot)
    const active = (r) => ['pending', 'approved for setup'].includes(r.status)
    const n = pair.flatMap((p) => p.requests || []).filter(active).length
    list.replaceChildren(
      node(
        'p',
        n
          ? n + ' open ' + (n === 1 ? 'request' : 'requests')
          : 'Nothing needs your attention right now.',
      ),
    )
    for (const p of pair) {
      const block = node('div', null, 'details')
      const rows = p.requests || []
      block.append(node('h3', p.name))
      if (!rows.some(active))
        block.append(node('p', 'No open requests.', 'muted'))
      const past = node('details')
      past.append(node('summary', 'Previous requests'))
      for (const r of [...rows].reverse()) {
        const card = node('article')
        card.append(
          node('small', requestStatus[r.status] || r.status),
          node('strong', r.title),
          node('p', r.reason || 'Details available in the creator console.'),
          node('time', when(r.at)),
        )
        ;(active(r) ? block : past).append(card)
      }
      if (rows.some((r) => !active(r))) block.append(past)
      list.append(block)
    }
    list.append(
      node(
        'p',
        'Anyone can read these requests. Only the creator can approve them or add things.',
        'muted',
      ),
    )
  }
  paintBoard()
  const onUpdate = () => {
    if (list.isConnected) paintBoard()
  }
  window.addEventListener('board', onUpdate)
  cleaners.push(() => window.removeEventListener('board', onUpdate))
}
const admin = () =>
  creator({ body, node, button, open, download, when, workCard: card })
async function update() {
  if (document.hidden) return
  try {
    const res = await fetch('/api/world?resident=' + slot)
    if (!res.ok) throw Error()
    const s = await res.json()
    lastFetch = Date.now()
    offset = s.serverTime - lastFetch
    world = s
    const hunt = s.hunt || s.other?.hunt
    if (hunt && hunt.start > s.serverTime)
      notice(
        'The Maw is approaching ' +
          hunt.name +
          ' · ' +
          Math.ceil((hunt.start - s.serverTime) / 1000) +
          ' seconds',
      )
    if (hunt && !window.mawTimer) {
      window.mawTimer = setTimeout(
        () => {
          window.mawTimer = null
          update()
        },
        Math.max(4000, hunt.end - s.serverTime + 1000),
      )
    }
    if (s.other) {
      const tabs = $('pair')
      tabs.hidden = false
      const pair = [s, s.other].sort((a, b) => a.slot - b.slot)
      const waiting = pair
        .flatMap((p) => p.requests || [])
        .filter((r) =>
          ['pending', 'approved for setup'].includes(r.status),
        ).length
      const board = button(
        'Requests' + (waiting ? ' · ' + waiting : ''),
        requests,
        'askTab',
      )
      tabs.replaceChildren(
        ...pair.map((p) => {
          const b = button(
            displayFounder(p, p.id === s.id ? s.other : s),
            () => {
              if (slot !== p.slot) location.assign('/?resident=' + p.slot)
            },
          )
          b.setAttribute('aria-pressed', String(slot === p.slot))
          return b
        }),
        board,
      )
    }
    window.dispatchEvent(new Event('board'))
    $('name').textContent = displayFounder(s, s.other)
    clock()
    if (!replay) render?.change(s)
    if (s.seq > latest && !s.activity?.painting) {
      latest = s.seq
      if (s.latestArt) render?.art(s.latestArt)
      else if (s.audit.some((a) => a.kind === 'art'))
        history()
          .then((r) => {
            const a = r.entries.find((x) => x.kind === 'art' && x.work)
            if (a) render?.art(a.work.content)
          })
          .catch(() => {})
    }
  } catch {
    if (!world) $('loading').textContent = 'Waiting for headquarters…'
    clock()
  }
}
try {
  render = viewer(canvas, inspect)
} catch (e) {
  console.error(e)
  $('loading').textContent = '3D requires WebGL 2'
}
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (replay) returnLive()
    vertical(false)
    menu.hidden = true
  }
})
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) update()
})
clock()
update()
setInterval(clock, 3000)
setInterval(update, 26000)
if (new URLSearchParams(location.search).has('drawings')) archive('Drawings')
else if (new URLSearchParams(location.search).has('creations'))
  archive('Creations')
else if (new URLSearchParams(location.search).has('research'))
  archive('Research')
else if (new URLSearchParams(location.search).has('opinions')) opinions()
else if (new URLSearchParams(location.search).has('requests')) requests()
else if (location.pathname === '/creator') admin()

$('brand').onclick = () => location.assign('/')
