import { build } from 'esbuild'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
mkdirSync('dist', { recursive: true })
const base = {
  bundle: true,
  format: 'esm',
  target: 'es2022',
  minify: true,
  legalComments: 'inline',
}
if (existsSync('public/main.mjs')) {
  const { outputFiles } = await build({
    ...base,
    entryPoints: ['public/main.mjs'],
    write: false,
  })
  const font = (name) =>
    readFileSync(
      'node_modules/@fontsource-variable/' +
        name +
        '/files/' +
        name +
        '-latin-wght-normal.woff2',
    ).toString('base64')
  const files = {
    '/office': [
      readFileSync('public/hq.html', 'utf8'),
      'text/html; charset=utf-8',
    ],
    '/hq.js': [
      (await build({ ...base, entryPoints: ['public/hq.mjs'], write: false }))
        .outputFiles[0].text,
      'text/javascript',
    ],
    '/hq.css': [
      readFileSync('public/hq.css', 'utf8').replace('DMSANS', font('dm-sans')),
      'text/css',
    ],
    '/glade.js': [outputFiles[0].text, 'text/javascript'],
    '/glade.css': [
      readFileSync('public/style.css', 'utf8')
        .replace('DMSANS', font('dm-sans'))
        .replace('FRAUNCES', font('fraunces')),
      'text/css',
    ],
    '/': [
      readFileSync('public/index.html', 'utf8'),
      'text/html; charset=utf-8',
    ],
  }
  writeFileSync(
    'dist/web.mjs',
    'const files=' +
      JSON.stringify(files) +
      ';export function web(p){return files[p==="/creator"?"/":p]}',
  )
}
await build({
  ...base,
  entryPoints: ['src/worker.mjs'],
  outfile: 'dist/worker.mjs',
})
