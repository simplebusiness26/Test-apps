// Emit a standalone finite hypertext app. Page bodies are text, never markup.
export function website(pages) {
  const escape = (t) =>
    String(t)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
  const sections = pages.map(({ color, title, text, links }, i) => {
    const bg = /^#[a-f0-9]{6}$/i.test(color) ? color : '#123539'
    const nav = links
      .filter(([, index]) => Number.isInteger(index) && pages[index])
      .map(([label, index]) => `<a href="#p${index}">${escape(label)}</a>`)
      .join('')
    return `<section id="p${i}" style="border-color:${bg}"><h1>${escape(title)}</h1><p>${escape(text)}</p><nav>${nav}</nav></section>`
  })
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(pages[0].title)}</title><style>body{margin:0;background:#101e26;color:#fcfaf0;font:18px/1.6 system-ui;display:grid;place-items:center;min-height:100svh}main{width:min(90vw,38rem)}section{padding:clamp(1.2rem,6vw,3.5rem);border-top:14px solid;border-radius:22px;background:#1c2e39;display:none}h1{line-height:1.1;letter-spacing:-.035em}p{white-space:pre-line}section:target,section:last-child{display:block}section:target~section{display:none}nav{display:flex;flex-wrap:wrap;gap:.75em}a{padding:.6em 1em;background:#adf5de;border-radius:12px;color:#102029;text-decoration:none}</style><main>${sections.reverse().join('')}</main></html>`
}
