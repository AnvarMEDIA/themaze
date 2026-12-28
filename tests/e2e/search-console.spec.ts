import { test, expect, type APIRequestContext } from '@playwright/test'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { clientSlugsOf, INDEXED_TAGS, indexedTagsOf, MIN_PROJECTS_TO_INDEX } from '../../lib/portfolio'
import { VALID_CATEGORIES, slugify } from '../../lib/utils'
import { SERVICE_SLUGS } from '../../lib/services'
import type { Project } from '../../lib/types'

/**
 * What the Search Console report of 24 December 2026 found: links to pages
 * that do not exist, visits spent on client pages with one project, the old
 * site's addresses, and cases answering 404 when the store did not answer.
 */
test.skip(({ isMobile }) => isMobile, 'addresses and data: once is enough')

/** The projects as the server has them: another file's fixtures can sit in this process's own store. */
const published = async (request: APIRequestContext) => (await (await request.get('/api/portfolio')).json()) as Project[]
const hrefs = (html: string) =>
  [...new Set([...html.matchAll(/href="(\/[^"#?]*)(?:[?#][^"]*)?"/g)].map((m) => m[1] ?? ''))]
    .filter((h) => !h.startsWith('/_next') && !h.startsWith('/api/'))
/**
 * The first answer, redirect or not. Without cookies, as a crawler asks:
 * the language cookie a visit to /uz leaves would send the next address
 * without a prefix to /uz as well.
 */
const status = async (baseURL: string | undefined, path: string) => {
  const res = await fetch(new URL(path, baseURL), { redirect: 'manual' })
  return { code: res.status, to: res.headers.get('location') ?? '' }
}
/** The path a redirect points at, whether it is given whole or not. */
const pathOf = (to: string) => new URL(to, 'http://x').pathname

test('no page links to an address that does not exist', async ({ request }) => {
  const projects = await published(request)
  const from = ['/', '/ru', '/uz', '/services', ...SERVICE_SLUGS.map((s) => `/services/${s}`), '/portfolio', '/about', '/contact', '/internship',
    ...projects.map((p) => `/portfolio/${p.slug}`)]
  const links = new Map<string, string>()
  for (const page of from) {
    const res = await request.get(page)
    // Another file may have just deleted its own project.
    if (res.status() !== 200) continue
    for (const h of hrefs(await res.text())) if (!links.has(h)) links.set(h, page)
  }
  expect(links.size).toBeGreaterThan(20)
  const broken: string[] = []
  for (const [href, page] of links) {
    if ((await request.get(href)).status() === 404 && (await request.get(page)).status() === 200) broken.push(`${href} (on ${page})`)
  }
  expect(broken).toEqual([])
})

test('a client with one project: the address leads to the project for good, and the project does not link back', async ({ request, baseURL }) => {
  const projects = await published(request)
  const single = clientSlugsOf(projects).filter((c) => c.count < MIN_PROJECTS_TO_INDEX)
  let checked = 0
  for (const c of single) {
    const project = projects.find((p) => slugify(p.client) === c.slug)!
    const html = await request.get(`/portfolio/${project.slug}`)
    if (html.status() !== 200) continue
    for (const prefix of ['', '/ru', '/uz']) {
      const { code, to } = await status(baseURL, `${prefix}/portfolio/client/${c.slug}`)
      expect(code, `${prefix} ${c.slug}`).toBe(308)
      expect(pathOf(to)).toBe(`${prefix}/portfolio/${project.slug}`)
    }
    expect(await html.text()).not.toContain('/portfolio/client/')
    if (++checked === 2) break
  }
  expect(checked).toBeGreaterThan(0)
})

test('a category with no project leads to the service of that name, for now', async ({ request, baseURL }) => {
  const used = new Set<string>((await published(request)).flatMap((p) => p.categories))
  const empty = VALID_CATEGORIES.find((c) => !used.has(c))
  test.skip(!empty, 'every category has a project here')
  for (const prefix of ['', '/ru', '/uz']) {
    // The page itself sends the browser on, and search engines with it.
    const html = await (await request.get(`${prefix}/portfolio/category/${empty}`, { maxRedirects: 0 })).text()
    expect(html).toContain(`<meta http-equiv="refresh" content="0;url=${prefix}/services/${empty}"/>`)
    expect(html).toMatch(/<meta name="robots" content="noindex, follow"\/>/)
  }
  expect((await status(baseURL, '/portfolio/category/no-such')).code).toBe(404)
})

test('of the tag pages only the chosen ones are for search; one named as a category leads to it', async ({ request, baseURL }) => {
  const p = (slug: string, tags: string[]) => ({ slug, tags, client: slug, categories: ['branding'] }) as unknown as Project
  const list = [p('a', ['FMCG', 'Halal']), p('b', ['FMCG', 'Halal', 'Technology'])]
  // FMCG: chosen, on two. Technology: chosen, on one. Halal: on two, not chosen.
  expect(indexedTagsOf(list).map((t) => t.slug)).toEqual(['fmcg'])

  const listed = [...(await (await request.get('/sitemap.xml')).text()).matchAll(/<loc>[^<]*\/portfolio\/tag\/([^<]+)<\/loc>/g)].map((m) => m[1] ?? '')
  expect(listed.filter((slug) => !INDEXED_TAGS.includes(slug))).toEqual([])

  const projects = await published(request)
  const tags = [...new Set(projects.flatMap((x) => x.tags ?? []).map(slugify).filter(Boolean))]
  const other = tags.find((t) => !INDEXED_TAGS.includes(t) && !VALID_CATEGORIES.includes(t))
  if (other) {
    const res = await fetch(new URL(`/portfolio/tag/${other}`, baseURL), { redirect: 'manual' })
    expect(res.status, other).toBe(200)
    expect(await res.text()).toMatch(/<meta name="robots" content="noindex, follow"\/>/)
  }
  const category = tags.find((t) => projects.some((x) => (x.categories as string[]).includes(t)))
  if (category) {
    const { code, to } = await status(baseURL, `/ru/portfolio/tag/${category}`)
    expect(code).toBe(308)
    expect(pathOf(to)).toBe(`/ru/portfolio/category/${category}`)
  }
  expect(Boolean(other || category), 'the sample projects have tags to check').toBe(true)
})

test('the sitemap dates a page by its last change: none from 2024, no Uzbek page older than the Uzbek version', async ({ request }) => {
  const xml = await (await request.get('/sitemap.xml')).text()
  const dates = new Map([...xml.matchAll(/<loc>https:\/\/www\.maze\.uz([^<]*)<\/loc>[\s\S]*?<lastmod>([^<]+)<\/lastmod>/g)].map((m) => [m[1] || '/', new Date(m[2] ?? '')]))
  const fixed = [...dates.keys()].filter((path) => !path.includes('/portfolio'))
  expect(fixed.length).toBeGreaterThan(40)
  for (const path of fixed) expect(dates.get(path)!.getTime(), path).toBeGreaterThan(Date.UTC(2026, 0, 1))
  for (const [path, date] of dates) if (/^\/uz(\/|$)/.test(path)) expect(date.getTime(), path).toBeGreaterThanOrEqual(Date.UTC(2026, 11, 19))
  // Rewritten in November, after the last project of their category was saved.
  for (const path of ['/services', '/ru/services/packaging', '/services/motion']) expect(dates.get(path)!.getTime(), path).toBeGreaterThanOrEqual(Date.UTC(2026, 10, 22))
  for (const [path, date] of dates) expect(date.getTime(), path).toBeLessThanOrEqual(Date.now() + 86_400_000)
})

test('the old addresses lead to the new ones for good: a 301', async ({ baseURL }) => {
  for (const [from, to] of [
    ['/home', '/'], ['/index.html', '/'], ['/en/home', '/'], ['/ru/home', '/ru'], ['/uz/home', '/uz'],
    ['/en', '/'], ['/en/about', '/about'], ['/en/services/naming', '/services/naming'],
  ] as const) {
    const res = await status(baseURL, from)
    expect(res.code, from).toBe(301)
    expect(pathOf(res.to), from).toBe(to)
  }
})

test('when the store does not answer, projects are the last ones read, never the samples; a change is refused', async () => {
  // A stand-in for the Blob API: lists one file and serves it, or fails.
  let up = false
  let writes = 0
  const stored = { projects: [{ id: 'real', slug: 'real-case', title: 'Real', client: 'Real', categories: ['naming'], tags: [], services: [], createdAt: '2026-01-01T00:00:00.000Z' }] }
  const server = http.createServer((req, res) => {
    if (req.method !== 'GET') { writes++; res.writeHead(500).end('{}'); return }
    if (!up) { res.writeHead(403, { 'content-type': 'application/json' }).end('{"error":{"code":"forbidden"}}'); return }
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/file`
    res.writeHead(200, { 'content-type': 'application/json' }).end(req.url?.startsWith('/file')
      ? JSON.stringify(stored)
      : JSON.stringify({ hasMore: false, blobs: [{ pathname: 'maze-data/portfolio-abc.json', url, downloadUrl: url, size: 1, uploadedAt: '2026-01-01T00:00:00.000Z' }] }))
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const env = { BLOB_READ_WRITE_TOKEN: 'vercel_blob_rw_test_test', VERCEL_BLOB_API_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, VERCEL_BLOB_RETRIES: '0' }
  const before = Object.fromEntries(Object.keys(env).map((k) => [k, process.env[k]]))
  // The store picks its backend as it loads: load it afresh, with Blob on.
  const drop = () => { for (const k of Object.keys(require.cache)) if (/[\\/]lib[\\/](store|portfolio|settings)\.ts$/.test(k)) delete require.cache[k] }
  Object.assign(process.env, env)
  drop()
  try {
    const p = require('../../lib/portfolio') as typeof import('../../lib/portfolio')
    await expect(p.getPublishedProjects()).rejects.toThrow('Blob read failed')
    await expect(p.getProjectBySlug('real-case')).rejects.toThrow('Blob read failed')
    up = true
    expect((await p.getPublishedProjects()).map((x) => x.slug)).toEqual(['real-case'])
    up = false
    expect((await p.getProjectBySlug('real-case'))?.title).toBe('Real')
    // A page that will be kept takes neither: it is built once the store answers.
    const { readForKeeps } = require('../../lib/store') as typeof import('../../lib/store')
    const { getSettings } = require('../../lib/settings') as typeof import('../../lib/settings')
    await expect(readForKeeps(() => p.getPublishedProjects())).rejects.toThrow('Blob read failed')
    await expect(readForKeeps(() => getSettings())).rejects.toThrow('Blob read failed')
    await expect(p.updateProject('real', { title: 'Changed' } as never)).rejects.toThrow('Blob read failed')
    await expect(p.createProject({ slug: 'new', title: 'New', client: 'New', categories: ['naming'] } as never)).rejects.toThrow('Blob read failed')
    expect(writes).toBe(0)
  } finally {
    for (const [k, v] of Object.entries(before)) { if (v === undefined) delete process.env[k]; else process.env[k] = v }
    drop()
    server.close()
  }
})
