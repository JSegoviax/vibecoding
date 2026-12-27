/**
 * Runs after `vite build`. Writes one HTML file per page in src/config/seo.ts, with that
 * page's own text, title and canonical in it, so crawlers that don't run JavaScript can read
 * the site. Visitors get the same HTML, and React takes it over once the scripts load.
 *
 * Also writes:
 *   404.html        for addresses that don't exist
 *   app-shell.html  the empty app, for multiplayer rooms (vercel.json sends them here)
 *   dicemarch-match.html  the same for Dicemarch matches, with the game's own preview picture
 *   sitemap.xml
 */
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { Writable } from 'node:stream'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { renderToPipeableStream } from 'react-dom/server'
import { build } from 'vite'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.join(root, 'dist')
const temp = path.join(root, 'node_modules', '.prerender')

const ROOT_DIV = '<div id="root"></div>'
const SEO_BLOCK = /<!-- seo:start -->[\s\S]*<!-- seo:end -->/

await build({
  root,
  logLevel: 'warn',
  build: { ssr: 'src/entry-server.tsx', outDir: temp, emptyOutDir: true, copyPublicDir: false },
})
const { APP_SHELL, MATCH_SHELL, NOT_FOUND, PAGES, createPage, headHtml, sitemapXml } = await import(
  pathToFileURL(path.join(temp, 'entry-server.js')).href
)

function renderToHtml(element) {
  return new Promise((resolve, reject) => {
    let html = ''
    const sink = new Writable({
      write(chunk, _encoding, done) {
        html += chunk
        done()
      },
      final(done) {
        resolve(html)
        done()
      },
    })
    const stream = renderToPipeableStream(element, {
      // Keep each page's text in place in the HTML, whatever its size
      progressiveChunkSize: Number.POSITIVE_INFINITY,
      onAllReady: () => stream.pipe(sink),
      onError: reject,
    })
  })
}

const template = await readFile(path.join(dist, 'index.html'), 'utf8')
if (!template.includes(ROOT_DIV) || !SEO_BLOCK.test(template)) {
  throw new Error('index.html is missing the root div or the seo:start / seo:end markers')
}
const page = (head, rootDiv) =>
  template.replace(SEO_BLOCK, () => head).replace(ROOT_DIV, () => rootDiv)

const manifest = JSON.parse(await readFile(path.join(dist, '.vite', 'manifest.json'), 'utf8'))

/** Links to the files that a page loads for itself, for its <head>. See `source` in seo.ts. */
function filesHtml(source) {
  if (!manifest[source]) throw new Error(`No built files for ${source}`)
  const css = new Set()
  const js = new Set()
  const visit = (key) => {
    const chunk = manifest[key]
    if (chunk.isEntry || js.has(chunk.file)) return
    js.add(chunk.file)
    chunk.css?.forEach((file) => css.add(file))
    chunk.imports?.forEach(visit)
  }
  visit(source)
  return [
    ...[...css].map((file) => `<link rel="stylesheet" crossorigin href="/${file}" />`),
    ...[...js].map((file) => `<link rel="modulepreload" crossorigin href="/${file}" />`),
  ].join('\n    ')
}

async function write(file, contents) {
  const target = path.join(dist, file)
  await mkdir(path.dirname(target), { recursive: true })
  await writeFile(target, contents)
}

for (const seo of PAGES) {
  const body = await renderToHtml(createPage(seo.path))
  const file = seo.path === '/' ? 'index.html' : `${seo.path.slice(1)}.html`
  const head = [headHtml(seo, true), seo.source && filesHtml(seo.source)].filter(Boolean).join('\n    ')
  await write(file, page(head, `<div id="root" data-prerendered="${seo.path}">${body}</div>`))
}
const notFound = await renderToHtml(createPage(NOT_FOUND.path))
await write('404.html', page(headHtml(NOT_FOUND, false), `<div id="root">${notFound}</div>`))
await write('app-shell.html', page(headHtml(APP_SHELL, false), ROOT_DIV))
await write(
  'dicemarch-match.html',
  page([headHtml(MATCH_SHELL, false), filesHtml(MATCH_SHELL.source)].join('\n    '), ROOT_DIV)
)
await write('sitemap.xml', sitemapXml())
await rm(temp, { recursive: true, force: true })
await rm(path.join(dist, '.vite'), { recursive: true, force: true })

console.log(`Prerendered ${PAGES.length} pages, 404.html, app-shell.html and sitemap.xml`)
