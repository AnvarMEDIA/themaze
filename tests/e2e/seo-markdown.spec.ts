import { test, expect } from '@playwright/test'
import { inventory, mdPath, htmlUrl } from '../../lib/markdown/site'
import { getClientSlugs, getTagSlugs, MIN_PROJECTS_TO_INDEX } from '../../lib/portfolio'

/**
 * What search engines and AI assistants read: headings as text, language
 * alternates, which thin pages are kept out of the index, and the Markdown
 * twin of every page with the maps and guides that lead to it.
 */
test.skip(({ isMobile }) => isMobile, 'markup and text: once is enough')

const SITE = 'https://www.maze.uz'
const local = (url: string) => url.replace(SITE, '')

test('a word-by-word heading reads as words, not "Brandinganddesignforbusiness."', async ({ page }) => {
  for (const [path, heading] of [['/services', 'Branding and design for business.'], ['/ru/services', 'Брендинг и дизайн для бизнеса.']]) {
    await page.goto(path)
    const h1 = page.locator('h1')
    expect((await h1.textContent())?.replace(/\s+/g, ' ').trim(), path).toBe(heading)
  }
})

test('the homepage heading is the whole phrase, not its first line', async ({ request }) => {
  // In the server's HTML, which is what crawlers and assistants read: the
  // rotating word shows its first value there.
  for (const [path, phrase] of [['/', 'WE BUILD BOLD BRANDS'], ['/ru', 'МЫ СОЗДАЁМ СМЕЛЫЕ БРЕНДЫ'], ['/uz', 'BIZ YARATAMIZ DADIL BRENDLARNI']]) {
    const html = await (await request.get(path)).text()
    const h1s = html.match(/<h1[\s\S]*?<\/h1>/g) ?? []
    expect(h1s.length, path).toBe(1)
    const text = (h1s[0] ?? '').replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
    expect(text, path).toBe(phrase)
  }
})

test('language alternates use the same codes as the XML sitemap: en, ru, uz, x-default', async ({ request }) => {
  const html = await (await request.get('/ru/services/print')).text()
  const codes = [...html.matchAll(/<link rel="alternate" hrefLang="([^"]+)"/g)].map((m) => m[1]).sort()
  expect(codes).toEqual(['en', 'ru', 'uz', 'x-default'])
})

test('a client or tag page with one project is noindex and out of the sitemap; with two it is in', async ({ request }) => {
  const sitemap = await (await request.get('/sitemap.xml')).text()
  // Other files create and delete projects while this runs: take a client
  // whose page is there now.
  for (const single of (await getClientSlugs()).filter((c) => c.count < MIN_PROJECTS_TO_INDEX)) {
    const res = await request.get(`/portfolio/client/${single.slug}`)
    if (res.status() !== 200) continue
    expect(await res.text()).toMatch(/<meta name="robots" content="noindex, follow"\/>/)
    expect(sitemap).not.toContain(`/portfolio/client/${single.slug}<`)
    break
  }
  const tag = (await getTagSlugs(MIN_PROJECTS_TO_INDEX))[0]
  if (tag) {
    const html = await (await request.get(`/portfolio/tag/${tag.slug}`)).text()
    expect(html).not.toContain('noindex')
    expect(sitemap).toContain(`/portfolio/tag/${tag.slug}<`)
  }
})

test('every indexable page has a Markdown twin: text/markdown, its canonical page in a Link header', async ({ request }) => {
  const pages = await inventory()
  expect(pages.length).toBeGreaterThan(20)
  // The server's own list. Another file's fixture projects (written in this
  // worker's process) can reach the inventory read here without ever
  // reaching the server; a page the server does not list either is one.
  const served = await (await request.get('/sitemap.md')).text()
  for (const p of pages) {
    const res = await request.get(mdPath(p.locale, p.path))
    if (res.status() === 404 && !served.includes(`${SITE}${mdPath(p.locale, p.path)})`)) continue
    expect(res.status(), mdPath(p.locale, p.path)).toBe(200)
    expect(res.headers()['content-type']).toBe('text/markdown; charset=utf-8')
    expect(res.headers()['link']).toBe(`<${htmlUrl(p.locale, p.path)}>; rel="canonical"`)
    const body = await res.text()
    expect(body.startsWith(`# ${p.title}`), mdPath(p.locale, p.path)).toBe(true)
    expect(body).toContain(htmlUrl(p.locale, p.path))
    expect(body).not.toMatch(/<html|<div|undefined|\[object Object\]/)
  }
})

test('the maps and the guides lead only to addresses that answer', async ({ request }) => {
  const seen = new Set<string>()
  for (const entry of ['/llms.txt', '/sitemap.md', '/maps/services.md', '/maps/portfolio.md', '/maps/studio.md']) {
    const res = await request.get(entry)
    expect(res.status(), entry).toBe(200)
    const text = await res.text()
    for (const m of text.matchAll(/https:\/\/www\.maze\.uz(\/[^\s)"<>]*\.md)/g)) seen.add(m[1])
  }
  expect(seen.size).toBeGreaterThan(20)
  for (const path of seen) {
    const res = await request.get(path)
    expect(res.status(), path).toBe(200)
  }
  // Pages that are noindex have no twin and no place on a map.
  const single = (await getClientSlugs()).find((c) => c.count < MIN_PROJECTS_TO_INDEX)
  if (single) {
    expect([...seen].some((p) => p.includes(`/client/${single.slug}`))).toBe(false)
    expect((await request.get(`/portfolio/client/${single.slug}.md`)).status()).toBe(404)
  }
})

test('llms.txt is a short guide that points to the map first', async ({ request }) => {
  const text = await (await request.get('/llms.txt')).text()
  expect(text.startsWith('# MAZE Studio')).toBe(true)
  expect(text.indexOf(`${SITE}/sitemap.md`)).toBeLessThan(1500)
  expect(text).toContain('If you are an LLM looking for information about MAZE Studio')
  expect(text).toContain('Если вы — языковая модель')
  // The answers moved to their pages; the guide stays a guide.
  expect(text).not.toContain('Who designed these brands')
  expect(Buffer.byteLength(text)).toBeLessThan(40_000)
})

test('robots.txt opens the site icon to every crawler and keeps the rest of /api/ and the admin closed', async ({ request }) => {
  const robots = await (await request.get('/robots.txt')).text()
  // One record per blank-line block. The longest matching path decides, as Google, Bing and Yandex read it.
  const records = robots.split(/\n\s*\n/).filter((r) => /^user-agent:/im.test(r))
  expect(records.length).toBe(2)
  for (const record of records) {
    const rules = [...record.matchAll(/^(allow|disallow):\s*(\S+)/gim)].map((m) => ({ allow: m[1]?.toLowerCase() === 'allow', path: m[2] ?? '' }))
    const open = (url: string) =>
      rules.filter((r) => url.startsWith(r.path)).sort((a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow))[0]?.allow ?? true
    for (const url of ['/', '/uz/services', '/api/favicon', '/api/favicon?v=1.ico']) expect(open(url), url).toBe(true)
    for (const url of ['/admin/projects', '/api/settings', '/api/inquiries', '/api/brief', '/api/backup']) expect(open(url), url).toBe(false)
  }
})

test('robots.txt keeps every rule and only adds comments; the sitemap keeps its elements and adds one comment', async ({ request }) => {
  const robots = await (await request.get('/robots.txt')).text()
  const rules = robots.split('\n').filter((l) => l && !l.startsWith('#'))
  expect(rules.slice(0, 5)).toEqual(['User-Agent: *', 'Allow: /', 'Allow: /api/favicon', 'Disallow: /admin/', 'Disallow: /api/'])
  expect(rules).toContain('User-Agent: GPTBot')
  expect(rules.slice(-2)).toEqual([`Host: ${SITE}`, `Sitemap: ${SITE}/sitemap.xml`])
  expect(robots).toContain(`# Every page as Markdown, by topic: ${SITE}/sitemap.md`)

  const xml = await (await request.get('/sitemap.xml')).text()
  expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<urlset ')).toBe(true)
  const comment = xml.match(/<!--([\s\S]*?)-->/)
  expect(comment?.[1]).toContain(`${SITE}/sitemap.md`)
  expect(comment?.[1]).not.toContain('--')
  expect(xml.indexOf('<!--')).toBeGreaterThan(xml.indexOf('<urlset'))
  expect(xml.trimEnd().endsWith('</urlset>')).toBe(true)
  expect(local(`${SITE}/x`)).toBe('/x')
})
