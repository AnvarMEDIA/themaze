import { test, expect } from '@playwright/test'
import { logoWorks } from '../../lib/logoWork'
import { serviceContent } from '../../lib/serviceContent'
import { RELATED_SERVICES, SERVICE_SLUGS } from '../../lib/services'
import type { Project } from '../../lib/types'
import { blockTrackers } from './trackers'

/** /services/logo: a service with a page and no portfolio category. */

const PAGES = [
  { locale: 'en', prefix: '', title: 'Logo Design in Tashkent | MAZE Studio', h1: 'Logo Design in Tashkent' },
  { locale: 'ru', prefix: '/ru', title: 'Разработка логотипа в Ташкенте | MAZE Studio', h1: 'Разработка логотипа в Ташкенте' },
  { locale: 'uz', prefix: '/uz', title: 'Toshkentda logotip yaratish | MAZE Studio', h1: 'Toshkentda logotip yaratish' },
] as const

const text = (html: string) => html.replace(/<[^>]+>/g, '').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()

for (const { locale, prefix, title, h1 } of PAGES) {
  test(`${prefix}/services/logo: title, heading, a short answer, and data that says what the page says`, async ({ request }) => {
    const html = await (await request.get(`${prefix}/services/logo`)).text()
    expect(html).toContain(`<title>${title}</title>`)
    const headings = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)].map((m) => text(m[1]))
    expect(headings).toEqual([h1])
    expect(html).toContain(`<link rel="canonical" href="https://www.maze.uz${prefix}/services/logo"/>`)
    for (const l of ['x-default', 'en', 'ru', 'uz']) expect(html).toContain(`hrefLang="${l}"`)

    const content = serviceContent(locale, 'logo')
    const words = content.intro.match(/[\p{L}\p{N}ʻʼ-]+/gu)!.length
    expect(words, 'the short answer is 40 to 60 words').toBeGreaterThanOrEqual(40)
    expect(words).toBeLessThanOrEqual(60)
    const main = text(html.slice(html.indexOf('<main'), html.indexOf('</main>')))
    expect(main).toContain(content.intro)
    // Not the identity page's words over again.
    expect(content.intro).not.toBe(serviceContent(locale, 'identity').intro)

    const data = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)]
      .flatMap((m) => { const d = JSON.parse(m[1]); return d['@graph'] ?? (Array.isArray(d) ? d : [d]) })
    const byType = (t: string) => data.find((d) => d['@type'] === t)
    expect(byType('Service').name).toBe(content.title)
    expect(byType('BreadcrumbList').itemListElement).toHaveLength(3)
    const faq = byType('FAQPage').mainEntity as Array<{ name: string; acceptedAnswer: { text: string } }>
    expect(faq).toHaveLength(content.faq.length)
    for (const q of faq) {
      expect(main).toContain(q.name)
      expect(main).toContain(q.acceptedAnswer.text)
    }

    // The way to the identity page, and back.
    expect(html).toContain(`href="${prefix}/services/identity"`)
    expect(await (await request.get(`${prefix}/services/identity`)).text()).toContain(`href="${prefix}/services/logo"`)
  })
}

test('the logo page is in every list of services: the site, the sitemap, the maps for assistants', async ({ request }) => {
  const get = async (path: string) => (await request.get(path)).text()
  for (const { prefix, h1 } of PAGES) {
    expect(await get(`${prefix}/services`), prefix).toContain(`href="${prefix}/services/logo"`)
    expect(await get(prefix || '/'), prefix).toContain(`href="${prefix}/services/logo"`)
    const md = await get(`${prefix}/services/logo.md`)
    expect(text(md)).toContain(`# ${h1}`)
    expect(md).toContain('| --- | --- | --- |')
  }
  const sitemap = await get('/sitemap.xml')
  for (const { prefix } of PAGES) for (const s of SERVICE_SLUGS) expect(sitemap).toContain(`<loc>https://www.maze.uz${prefix}/services/${s}</loc>`)
  for (const map of ['/llms.txt', '/llms-full.txt', '/sitemap.md', '/maps/services.md']) expect(await get(map), map).toMatch(/services\/logo(\.md)?\b/)
})

test('every service names others, never itself, and is named by at least one', () => {
  const named = new Set(Object.values(RELATED_SERVICES).flat())
  for (const s of SERVICE_SLUGS) {
    expect(RELATED_SERVICES[s]).not.toContain(s)
    expect(new Set(RELATED_SERVICES[s]).size).toBe(RELATED_SERVICES[s].length)
    expect(named.has(s), s).toBe(true)
  }
})

test('the logos shown: the picked ones first, others with a logo in place of the missing', () => {
  const project = (slug: string, services: string[], images = ['a', 'b', 'c']) =>
    ({ id: slug, slug, services, coverImage: images[0] ?? '', images }) as unknown as Project
  const works = logoWorks([
    project('plain', ['Naming']), project('extra-1', ['Logo design']), project('unto', ['Logo Design']),
    project('hocolate', ['Logo design'], ['only']), project('extra-2', ['Logo Design'], []),
  ])
  expect(works.map((w) => [w.project.slug, w.image, w.kind])).toEqual([
    ['hocolate', 'only', 'lettering'], ['unto', 'c', 'wordmark'], ['extra-1', 'a', null],
  ])
  const many = Array.from({ length: 12 }, (_, i) => project(`p${i}`, ['Logo Design']))
  expect(logoWorks(many)).toHaveLength(6)
})

test('the form at the end arrives with the service chosen and sends it', async ({ page }) => {
  await blockTrackers(page)
  let sent: Record<string, string> = {}
  await page.route('**/api/inquiries', (route) => {
    sent = route.request().postDataJSON()
    return route.fulfill({ status: 201, contentType: 'application/json', body: '{"ok":true}' })
  })
  await page.goto('/ru/services/logo')
  await page.locator('a[href="#request"]').click()
  const form = page.locator('#request form')
  await expect(form.locator('#cf-name')).toBeVisible()
  await expect(form.locator('#cf-service')).toHaveValue('Разработка логотипа')
  await form.locator('#cf-name').fill('Проверка')
  await form.locator('#cf-email').fill('tester@example.com')
  await form.locator('#cf-message').fill('Автоматическая проверка формы.')
  await page.waitForTimeout(2100)
  await form.getByRole('button').last().click()
  await expect.poll(() => sent.service).toBe('Разработка логотипа')
})
