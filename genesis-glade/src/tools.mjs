import {
  modules,
  tools,
  objectTypes,
  position,
  stations,
  actionSites,
} from './places.mjs'
export const check = (ok, why = 'invalid') => {
  if (!ok) throw Error(why)
}
export const str = (x, max = 100) =>
  typeof x === 'string' ? x.trim().slice(0, max) : ''
export const plain = (x) =>
  x !== null && typeof x === 'object' && !Array.isArray(x)
export function clean(x, max = 100) {
  const v = str(x, max)
  check(v, 'missing_text')
  return v
}
const num = (x, lo, hi) => {
  check(Number.isFinite(x) && x >= lo && x <= hi, 'range')
  return x
}
function color(x) {
  check(typeof x === 'string' && /^#[a-f0-9]{6}$/i.test(x), 'hex_colour')
  return x
}
export function look(input) {
  check(plain(input), 'look')
  const result = {}
  for (const key of ['fur', 'accent', 'eyes', 'coat'])
    if (input[key] != null) result[key] = color(input[key])
  for (const key of ['ears', 'size', 'roundness', 'eyeSize'])
    if (input[key] != null) result[key] = num(input[key], 0.65, 1.35)
  for (const [key, options] of [
    ['hat', ['none', 'beret', 'sprout', 'flower', 'star']],
    ['wear', ['none', 'scarf', 'cape', 'vest']],
  ])
    if (input[key] != null) {
      check(options.includes(input[key]), 'accessory')
      result[key] = input[key]
    }
  check(Object.keys(result).length, 'empty_look')
  return result
}
export function art(x) {
  check(
    plain(x) &&
      Array.isArray(x.shapes) &&
      x.shapes.length > 0 &&
      x.shapes.length <= 48,
    'art_format',
  )
  return {
    background: color(x.background),
    shapes: x.shapes.map((s) => {
      const kinds = {
        circle: ['x', 'y', 'r'],
        rect: ['x', 'y', 'w', 'h'],
        line: ['x', 'y', 'x2', 'y2', 'width'],
      }
      check(plain(s) && Object.hasOwn(kinds, s.type), 'shape')
      let o = { type: s.type, color: color(s.color) }
      for (const k of kinds[s.type])
        o[k] = num(s[k], ['width', 'w', 'h', 'r'].includes(k) ? 0.1 : 0, 100)
      return o
    }),
  }
}
export function model(x) {
  check(Array.isArray(x) && x.length > 0 && x.length <= 24, 'model_format')
  return x.map((p) => {
    check(
      Array.isArray(p) && p.length === 8 && objectTypes.includes(p[0]),
      'solid',
    )
    return [
      p[0],
      color(p[1]),
      ...p.slice(2, 5).map((v) => num(v, -4, 4)),
      ...p.slice(5).map((v) => num(v, 0.05, 5)),
    ]
  })
}
export function music(x) {
  check(Array.isArray(x) && x.length > 0 && x.length <= 100, 'music_format')
  return x.map((n) => {
    if (Number.isInteger(n)) n = [n, 1]
    check(Array.isArray(n) && n.length === 2 && Number.isInteger(n[0]), 'note')
    return [num(n[0], 21, 108), num(n[1], 0.125, 4)]
  })
}
// An interpreted, closed numeric language. There is no JavaScript evaluation,
// property lookup, host API, dynamic import, memory address, I/O or recursion in programs.
export function calculate(src) {
  check(typeof src === 'string' && src.length <= 1400, 'program_size')
  const env = new Map([['pi', Math.PI]]),
    out = []
  let tests = 0,
    fuel = 500
  for (let line of src.split(/[\n;]/)) {
    line = line.trim()
    if (!line) continue
    const t = line.match(/\d+(?:\.\d+)?|[a-zA-Z_]\w*|==|[^\s]/g)
    let i = 0
    function expr(min = 0, depth = 0) {
      check(--fuel >= 0 && depth < 24, 'program_limit')
      let a = t[i++],
        v
      if (a === '-') v = -expr(4, depth + 1)
      else if (a === '(') {
        v = expr(0, depth + 1)
        check(t[i++] === ')', 'parenthesis')
      } else if (env.has(a)) v = env.get(a)
      else if (
        ['sin', 'cos', 'sqrt', 'abs', 'floor', 'round'].includes(a) &&
        t[i++] === '('
      ) {
        v = Math[a](expr(0, depth + 1))
        check(t[i++] === ')', 'function')
      } else {
        check(/^\d+(\.\d+)?$/.test(a), 'unknown_symbol')
        v = Number(a)
      }
      while (i < t.length) {
        const op = t[i],
          prec = { '+': 1, '-': 1, '*': 2, '/': 2, '%': 2, '^': 3 }[op]
        if (!Number.isInteger(prec) || prec < min) break
        i++
        const r = expr(prec + 1, depth + 1)
        v =
          op === '+'
            ? v + r
            : op === '-'
              ? v - r
              : op === '*'
                ? v * r
                : op === '/'
                  ? v / r
                  : op === '%'
                    ? v % r
                    : v ** r
      }
      check(Number.isFinite(v), 'nonfinite')
      return v
    }
    if (t[0] === 'assert') {
      i++
      const a = expr()
      check(t[i++] === '==', 'assert_format')
      const b = expr()
      tests++
      out.push(Math.abs(a - b) < 1e-8 ? 'PASS' : 'FAIL')
    } else if (t[0] === 'print') {
      i++
      out.push(String(expr()))
    } else {
      if (t[0] === 'let') i++
      const id = t[i++]
      check(/^[A-Za-z_]\w{0,30}$/.test(id) && t[i++] === '=', 'assignment')
      env.set(id, expr())
    }
    check(
      i === t.length && env.size <= 48 && out.length <= 48,
      'program_format',
    )
  }
  check(out.length, 'need_print_or_assert')
  return {
    source: src,
    output: out,
    tests,
    failed: out.filter((x) => x === 'FAIL').length,
  }
}
export async function research(term, send = fetch) {
  const query = clean(term, 72)
  check(
    /^[\p{L}][\p{L}\p{M} \-']{1,71}$/u.test(query) &&
      query.split(/\s+/).length <= 8 &&
      !/[a-zA-Z]{26,}/.test(query),
    'topic_only',
  )
  // Only a topic leaves the Worker. The model can never set a URL, host, headers or method.
  const url = new URL('https://en.wikipedia.org/w/api.php')
  url.search = new URLSearchParams({
    action: 'query',
    generator: 'search',
    gsrsearch: query,
    gsrlimit: 2,
    gsrnamespace: 0,
    prop: 'extracts',
    exintro: 1,
    explaintext: 1,
    exchars: 1200,
    exlimit: 2,
    format: 'json',
    formatversion: 2,
  })
  let res
  try {
    res = await send(url.toString(), {
      redirect: 'manual',
      signal: AbortSignal.timeout(6500),
      headers: {
        'User-Agent':
          'GenesisGlade/1.0 (https://genesis-glade.ai-seo.workers.dev/; educational research)',
      },
    })
  } catch (e) {
    throw Error(
      e.name === 'TimeoutError' ? 'research_timeout' : 'research_transport',
    )
  }
  check(res.status < 300 || res.status >= 400, 'source_redirect')
  check(
    res.ok && res.headers.get('content-type')?.includes('json'),
    'source_unavailable',
  )
  const reader = res.body.getReader(),
    decoder = new TextDecoder()
  let data = '',
    bytes = 0
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    bytes += value.length
    if (bytes > 48000) {
      await reader.cancel()
      throw Error('article_limit')
    }
    data += decoder.decode(value, { stream: true })
  }
  const pages = JSON.parse(data + decoder.decode()).query?.pages
  check(Array.isArray(pages), 'no_result')
  const articles = pages
    .filter((p) => p.ns === 0 && Number.isInteger(p.pageid) && p.extract)
    .slice(0, 2)
    .map((p) => ({
      title: clean(p.title, 120),
      url: 'https://en.wikipedia.org/?curid=' + p.pageid,
      excerpt: clean(p.extract, 1100).replace(
        /[\u0000-\u001f\u202a-\u202e<>]/g,
        ' ',
      ),
    }))
  check(articles.length, 'no_result')
  return articles
}
export function install(w, mod, id, at) {
  check(modules.includes(mod), 'unknown_module')
  if (Object.hasOwn(tools, mod)) {
    check(!w.tools.includes(mod), 'already_installed')
    w.tools.push(mod)
    return
  }
  if (mod === 'plot') {
    check(w.land < 8, 'land_limit')
    w.land++
    return
  }
  check(
    w.objects.filter((o) => o.kind !== 'model').length < 12 + 6 * w.land &&
      w.objects.length < 65,
    'expand_land',
  )
  const free = (x) =>
    !w.objects.some((o) => Math.hypot(o.at[0] - x[0], o.at[1] - x[1]) < 2.5)
  const spots = Array.from({ length: 6 + w.land * 3 }, (_, i) => [
    -9 + (i % 6) * 3.6,
    -9 - 4 * Math.floor(i / 6),
  ]).concat(
    Array.from({ length: 6 + w.land * 3 }, (_, i) => [
      -9 + (i % 6) * 3.6,
      9 + 4 * Math.floor(i / 6),
    ]),
  )
  if (w.slot === 2) spots.reverse()
  const point = at || spots.find(free)
  check(
    point &&
      spots.some((s) => s[0] === point[0] && s[1] === point[1]) &&
      free(point),
    'plot_taken',
  )
  w.objects.push({
    kind: mod,
    site: (w.slot === 2 ? 'east' : 'site') + id,
    at: point,
  })
}
export const actions = [
  'develop',
  'search',
  'visit',
  'plan',
  'reflect',
  'message',
  'letter',
  'lookup',
  'note',
  'walk',
  'run',
  'sit',
  'sleep',
  'observe',
  'art',
  'music',
  'model',
  'code',
  'write',
  'invention',
  'diary',
  'request',
  'research',
  'recall',
  'style',
  'place',
  'rename',
  'move_object',
]
export const works = [
  'develop',
  'art',
  'music',
  'model',
  'code',
  'write',
  'invention',
]
export function validate(d, w) {
  check(plain(d) && typeof d.action === 'string', 'decision')
  let kind = str(d.action).toLowerCase(),
    tool = null
  if (w.tools.includes(kind)) {
    tool = kind
    kind = tools[kind]
  }
  check(actions.includes(kind), 'unknown_action')
  const name = !w.name || kind === 'rename' ? clean(d.name, 32) : w.name
  check(!/[<>{}\n@]/.test(name), 'name')
  const identity = !w.identity
    ? clean(d.identity, 120)
    : str(d.identity, 120) || w.identity
  const goal = str(d.goal, 150) || w.goal,
    memory = clean(d.memory, 480)
  check(goal, 'goal')
  const site = ['develop', 'code'].includes(kind)
    ? 'lab'
    : str(d.site, 24) || actionSites[kind] || w.site
  check(stations(w).includes(site), 'unknown_site')
  let content = d.content
  if (kind === 'diary') {
    const page = plain(content) ? content : content == null ? d.page : null
    content =
      typeof page === 'string'
        ? page
        : (page?.content ??
          page?.entry ??
          page?.text ??
          content ??
          d.entry ??
          d.text)
  }
  const title =
      str(d.title, 72) ||
      (kind === 'diary'
        ? str(content, 3200).split(/\s+/).slice(0, 6).join(' ').slice(0, 72)
        : kind === 'develop'
          ? str(d.project, 60) || 'main.js'
          : works.includes(kind)
            ? str(d.project, 60) || 'Untitled ' + kind + ' #' + (w.seq + 1)
            : ''),
    project = str(d.project, 60)
  if (works.includes(kind) || ['diary', 'request'].includes(kind))
    check(title, 'title')
  if (['write', 'invention', 'diary', 'request', 'code'].includes(kind)) {
    check(
      typeof content === 'string' && content.trim() && content.length <= 3200,
      'text',
    )
    content = content.trim()
  } else if (['message', 'letter'].includes(kind)) {
    content = clean(content, 450)
  } else if (['art', 'music', 'model', 'style'].includes(kind)) {
    if (typeof content === 'string') content = JSON.parse(content)
    content = { art, music, model, style: look }[kind](content)
  } else if (kind === 'research') content = clean(d.topic || content, 72)
  else if (kind === 'place') {
    content = clean(content, 20)
    check(
      ['flower', 'tree', 'bench', 'lantern', 'pond'].includes(content),
      'object',
    )
  } else if (kind === 'move_object') {
    content = clean(content, 24)
    check(
      w.objects.some((o) => o.site === content && o.kind !== 'model'),
      'unknown_object',
    )
  } else if (kind === 'recall') {
    check(
      Number.isSafeInteger(d.ref) && d.ref > 0 && d.ref <= w.seq,
      'unknown_ref',
    )
    content = d.ref
  } else content = null
  const refs = Array.isArray(d.refs) ? d.refs.slice(0, 5) : []
  check(
    refs.every((n) => Number.isSafeInteger(n) && n > 0 && n <= w.seq),
    'refs',
  )
  return {
    name,
    identity,
    goal,
    memory,
    kind,
    tool,
    site,
    title,
    content,
    project,
    refs,
    done: d.done === true,
    share: kind === 'diary' || d.share === true,
    preference: str(d.preference, 128),
    relationship: str(d.relationship, 128),
    minutes: Number.isFinite(d.minutes)
      ? Math.max(0, Math.min(720, d.minutes))
      : 0,
  }
}
