import { QuickJS } from 'quickjs-wasi'
import easing from './easing.mjs'
import { check, plain, str } from './tools.mjs'
// Every invocation owns a fresh WASM instance. No host callbacks, module loader,
// shared context, environment, DOM, network, or filesystem is given to the guest.
export async function runJS(files, wasm = globalThis.GLADE_ENGINE) {
  check(wasm, 'engine_missing')
  let turns = 0
  const vm = await QuickJS.create({
    wasm,
    memoryLimit: 2 * 1024 * 1024,
    maxStackSize: 131072,
    interruptHandler: () => ++turns > 10,
  })
  try {
    const code = `"use strict";const Bezier=(function(){const module={};${easing};return module.exports})();const {print,assert,report}=(()=>{let checks=0;const logs=[],encode=JSON.stringify;return {print(...a){if(logs.length<10)logs.push(a.join(' ').slice(0,200))},assert(test,label='assertion'){if(!test)throw Error(label);checks++},report(pages){return encode({__proto__:null,logs,checks,pages}).slice(0,6400)}}})();const console={log:print};
${files['lib.js'] || ''}
${files['main.js'] || ''}
${files['test.js'] || ''}
report(typeof build==='function'?build():null)`
    const h = vm.evalCode(code, 'project.js')
    try {
      const o = JSON.parse(h.toString())
      check(
        Array.isArray(o.logs) &&
          o.logs.every((x) => typeof x === 'string') &&
          Number.isSafeInteger(o.checks),
        'program_format',
      )
      if (o.pages != null) {
        check(
          Array.isArray(o.pages) && o.pages.length > 0 && o.pages.length <= 24,
          'program_format',
        )
        o.pages = o.pages.map((p) => {
          check(
            plain(p) && str(p.title) && typeof p.text === 'string',
            'program_format',
          )
          return {
            title: str(p.title, 90),
            text: str(p.text, 1200),
            color: /^#[a-f0-9]{6}$/i.test(p.color) ? p.color : '#163335',
            links: (p.links || []).slice(0, 8).map(([label, i]) => {
              check(
                str(label) && Number.isInteger(i) && o.pages[i],
                'program_format',
              )
              return [str(label, 64), i]
            }),
          }
        })
      }
      return { status: 'ran', logs: o.logs, checks: o.checks, pages: o.pages }
    } finally {
      h.dispose()
    }
  } catch (e) {
    return {
      status: 'error',
      error: String(e?.message || 'execution failed').slice(0, 200),
    }
  } finally {
    vm.dispose()
  }
}
export async function develop(input, base = {}, engine) {
  check(plain(input) && Object.keys(input).length, 'program_format')
  const files = { ...base }
  for (const [path, value] of Object.entries(input)) {
    check(
      ['main.js', 'test.js', 'lib.js', 'notes.md'].includes(path) &&
        typeof value === 'string',
      'program_format',
    )
    files[path] = value
  }
  check(files['main.js'] && JSON.stringify(files).length < 8500, 'program_size')
  return { files, result: await runJS(files, engine) }
}
export const domains = [
  'developer.mozilla.org',
  'developers.cloudflare.com',
  'web.dev',
  'en.wikipedia.org',
  'www.w3.org',
  'docs.python.org',
  'threejs.org',
  'arxiv.org',
  'www.nasa.gov',
  'science.nasa.gov',
  'www.gutenberg.org',
  'www.rfc-editor.org',
  'www.britannica.com',
  'www.bbc.com',
  'github.com',
  'docs.github.com',
  'openlibrary.org',
  'news.ycombinator.com',
  'www.npmjs.com',
  'nodejs.org',
  'www.khanacademy.org',
  'www.nature.com',
  'mathworld.wolfram.com',
  'www.smithsonianmag.com',
  'www.metmuseum.org',
  'www.tate.org.uk',
  'www.blender.org',
]
function safe(a, base) {
  try {
    const u = new URL(a, base)
    if (
      u.protocol !== 'https:' ||
      u.port ||
      u.username ||
      u.password ||
      !domains.includes(u.hostname) ||
      u.search ||
      u.pathname.length > 180 ||
      /auth|logout|signin|settings|token|account|login/i.test(u.pathname)
    )
      return
    return u.origin + u.pathname
  } catch {}
}
async function read(url, send, html = false) {
  const r = await send(url, {
    redirect: 'manual',
    signal: AbortSignal.timeout(7500),
    headers: {
      'User-Agent':
        'GladeResearch/2.0 (+https://genesis-glade.ai-seo.workers.dev/)',
      Accept: html ? 'text/html' : 'application/json',
    },
  })
  check(
    r.ok &&
      r.body &&
      r.headers.get('content-type')?.includes(html ? 'text/html' : 'json'),
    'source_unavailable',
  )
  const reader = r.body.getReader(),
    dec = new TextDecoder()
  let data = ''
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    data += dec.decode(value, { stream: true })
    if (data.length > 240000) {
      await reader.cancel()
      break
    }
  }
  return html ? data : JSON.parse(data)
}
const clean = (t) =>
  String(t || '')
    .replace(/<[^>]{0,300}>/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/&amp;/g, '&')
    .trim()
export async function browse(d, send = fetch) {
  if (d.action === 'visit') {
    const url = safe(d.url)
    check(url, 'blocked_site')
    const page = await read(url, send, true)
    const links = []
    for (const m of page.matchAll(
      /<a\b[^>]{0,400}?href=["']([^"']{1,240})["'][^>]{0,250}>([^<]{2,90})<\/a>/gi,
    )) {
      const next = safe(m[1], url)
      if (next && next !== url && !links.some((a) => a.url === next))
        links.push({ url: next, title: clean(m[2]) })
      if (links.length >= 10) break
    }
    const excerpt = clean(
      [...page.matchAll(/<p\b[^>]*>([\s\S]{12,5000}?)<\/p>/gi)]
        .map((m) => m[1])
        .join(' '),
    ).slice(0, 1800)
    check(excerpt, 'no_result')
    return [
      {
        url,
        title: clean(page.match(/<title[^>]*>([^<]+)/i)?.[1] || url).slice(
          0,
          120,
        ),
        excerpt,
        links,
      },
    ]
  }
  const q = str(d.topic, 64)
  check(
    /^[\p{L}0-9 -]{2,64}$/u.test(q) && !/[a-z0-9]{25}/i.test(q),
    'topic_only',
  )
  const term = encodeURIComponent(q)
  let rows = []
  if (d.service === 'books') {
    const r = await read(
      'https://openlibrary.org/search.json?limit=5&fields=key,title,first_sentence&q=' +
        term,
      send,
    )
    rows = r.docs.map((x) => [
      x.title,
      'https://openlibrary.org' + x.key,
      x.first_sentence?.[0],
    ])
  } else if (d.service === 'packages') {
    const r = await read(
      'https://registry.npmjs.org/-/v1/search?size=5&text=' + term,
      send,
    )
    rows = r.objects.map(({ package: x }) => [
      x.name,
      'https://www.npmjs.com/package/' + x.name,
      x.description,
    ])
  } else if (d.service === 'docs') {
    const r = await read(
      'https://developer.mozilla.org/api/v1/search?locale=en-US&q=' + term,
      send,
    )
    rows = r.documents.map((x) => [
      x.title,
      'https://developer.mozilla.org' + x.mdn_url,
      x.summary,
    ])
  } else {
    const r = await read(
      'https://hn.algolia.com/api/v1/search?tags=story&hitsPerPage=9&query=' +
        term,
      send,
    )
    rows = r.hits.map((x) => [x.title, x.url, x.story_text || x.title])
  }
  const articles = rows
    .filter((x) => x[0] && /^https:\/\//.test(x[1]))
    .slice(0, 5)
    .map(([title, url, body]) => ({
      title: clean(title).slice(0, 120),
      url: url.slice(0, 240),
      excerpt: clean(body || title).slice(0, 280),
      readable: !!safe(url),
    }))
  check(articles.length, 'no_result')
  return articles
}
