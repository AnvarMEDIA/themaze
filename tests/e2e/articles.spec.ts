import { test, expect, type APIRequestContext } from '@playwright/test'
import { SignJWT } from 'jose'
import { leadSentences, postLocales, publishProblem, sectionLocales } from '../../lib/postText'
import { parsePatch } from '../../lib/parsePatch'
import { PostUpdateSchema, ProjectUpdateSchema } from '../../lib/validation'
import type { Post } from '../../lib/posts'

/**
 * The articles section: it switches itself on with the first published
 * article, in the languages that article is written in, and a draft can be
 * read by the admin alone.
 */

const SECRET = process.env.JWT_SECRET
const BASE = process.env.PLAYWRIGHT_BASE_URL ?? `http://localhost:${process.env.PLAYWRIGHT_PORT ?? 3100}`
const LOCAL = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(BASE)

const headers = async () => ({
  cookie: `maze_admin_token=${await new SignJWT({ role: 'admin' })
    .setProtectedHeader({ alg: 'HS256' }).setIssuedAt()
    .setIssuer('maze.uz/admin').setAudience('maze.uz/admin-ui').setSubject('admin').setExpirationTime('10m')
    .sign(new TextEncoder().encode(SECRET))}`,
})

const words = (p: Partial<Post>): Post => ({
  id: 'x', slug: 'x', title: '', excerpt: '', body: '', coverImage: '', author: 'MAZE Studio', tags: [],
  status: 'draft', publishedAt: '2026-12-01T00:00:00.000Z', createdAt: '', updatedAt: '2026-12-01T00:00:00.000Z', ...p,
} as Post)

test.describe('An article’s languages', () => {
  test.skip(({ isMobile }) => isMobile, 'plain code: once is enough')

  test('are those with both a title and a text', () => {
    const post = words({ titleRu: 'Имя', bodyRu: 'Текст', titleUz: 'Nom', title: 'Name' })
    expect(postLocales(post)).toEqual(['ru'])
    expect(sectionLocales([post, words({ titleUz: 'Nom', bodyUz: 'Matn' })])).toEqual(['ru', 'uz'])
    expect(sectionLocales([])).toEqual([])
  })

  test('an empty or unchecked article cannot be published', () => {
    expect(publishProblem(words({ titleRu: 'Имя' }))?.[0]).toContain('Nothing to publish')
    expect(publishProblem(words({ titleRu: 'Имя', bodyRu: 'От [ПРОВЕРИТЬ] дней' }))?.[0]).toContain('RU')
    expect(publishProblem(words({ titleRu: 'Имя', bodyRu: 'Текст' }))).toBeNull()
  })

  test('its description ends with a sentence, not in the middle of one', () => {
    const long = `${'Первое предложение про названия. '.repeat(3)}${'И ещё одно, которое уже не помещается в описание страницы. '.repeat(3)}`
    const lead = leadSentences(long)
    expect(lead.length).toBeLessThanOrEqual(160)
    expect(lead).toMatch(/\.$/)
  })

  test('saving one field leaves the others as they were', () => {
    const post = parsePatch(PostUpdateSchema, { status: 'published' })
    expect(post.success && post.data).toEqual({ status: 'published' })
    const project = parsePatch(ProjectUpdateSchema, { featured: true })
    expect(project.success && project.data).toEqual({ featured: true })
  })
})

test.describe('The section', () => {
  test.skip(!SECRET || !LOCAL, 'needs the local server and its JWT_SECRET')
  test.skip(({ isMobile }) => isMobile, 'one store: once is enough')
  test.describe.configure({ mode: 'serial' })

  const SLUG = 'e2e-article'
  const DRAFT = {
    slug: SLUG,
    titleRu: 'Проверочная статья', titleUz: 'Sinov maqolasi',
    excerptRu: 'О чём эта статья.', excerptUz: 'Maqola nima haqida.',
    bodyRu: 'Короткий ответ в начале.\n\n## Первый раздел\n\n| Что | Зачем |\n|---|---|\n| Логотип | Узнают |\n\n## Второй раздел\n\nСмотрите [логотипы](/services/logo).\n\n## Третий раздел\n\nТекст.',
    bodyUz: 'Qisqa javob.\n\n## Birinchi boʻlim\n\nMatn.',
    services: ['logo', 'identity'],
  }
  let id = ''

  const status = async (request: APIRequestContext, path: string) =>
    (await request.get(path, { headers: { cookie: '' } })).status()

  async function remove(request: APIRequestContext) {
    const all = await (await request.get('/api/insights?all=1', { headers: await headers() })).json() as Post[]
    for (const p of all.filter((x) => x.slug === SLUG)) {
      await request.delete(`/api/insights/${p.id}?hard=1`, { headers: await headers() })
    }
  }
  const runsHere = (info: { project: { name: string } }) => Boolean(SECRET) && LOCAL && info.project.name !== 'mobile'
  test.beforeAll(async ({ request }, info) => { if (runsHere(info)) await remove(request) })
  test.afterAll(async ({ request }, info) => { if (runsHere(info)) await remove(request) })

  test('a file of drafts is shown first, then added, and never twice', async ({ request }) => {
    const send = async (query = '', as: Record<string, string> = {}) =>
      request.post(`/api/insights/import${query}`, { headers: as, data: [DRAFT] })

    expect((await send('?dry=1')).status()).toBe(401)
    const admin = await headers()
    const dry = await (await send('?dry=1', admin)).json()
    expect(dry.posts[0]).toMatchObject({ slug: SLUG, added: true, languages: ['ru', 'uz'] })
    const added = await (await send('', admin)).json()
    expect(added.posts[0].added).toBe(true)
    const again = await (await send('', admin)).json()
    expect(again.posts[0].added).toBe(false)

    const all = await (await request.get('/api/insights?all=1', { headers: admin })).json() as Post[]
    const mine = all.filter((p) => p.slug === SLUG)
    expect(mine).toHaveLength(1)
    expect(mine[0].status).toBe('draft')
    id = mine[0].id
  })

  test('a draft is nowhere without a login', async ({ request }) => {
    test.setTimeout(120_000)
    for (const path of [`/ru/insights/${SLUG}`, `/ru/insights/${SLUG}/preview`]) {
      expect(await status(request, path), path).toBe(404)
    }
    // At once, unless a run a moment ago had it published (see below).
    await expect.poll(() => status(request, `/ru/insights/${SLUG}.md`), { timeout: 70_000, intervals: [2000] }).toBe(404)
    expect(JSON.stringify(await (await request.get('/api/insights')).json())).not.toContain(SLUG)
    for (const path of ['/sitemap.xml', '/llms-full.txt']) {
      expect(await (await request.get(path)).text(), path).not.toContain(SLUG)
    }
    const preview = await request.get(`/ru/insights/${SLUG}/preview`, { headers: await headers() })
    expect(preview.status()).toBe(200)
    expect(await preview.text()).toContain('noindex')
  })

  test('an unchecked fact keeps it a draft', async ({ request }) => {
    const res = await request.patch(`/api/insights/${id}`, {
      headers: await headers(), data: { bodyRu: `${DRAFT.bodyRu}\n\nСрок [ПРОВЕРИТЬ].`, status: 'published' },
    })
    expect(res.status()).toBe(400)
    expect((await res.json()).error).toContain('ПРОВЕРИТЬ')
  })

  test('published, it opens in its own languages only', async ({ request, page }) => {
    test.setTimeout(120_000)
    const res = await request.patch(`/api/insights/${id}`, { headers: await headers(), data: { status: 'published' } })
    expect(res.status()).toBe(200)

    await expect.poll(() => status(request, `/ru/insights/${SLUG}`)).toBe(200)
    expect(await status(request, `/uz/insights/${SLUG}`)).toBe(200)
    expect(await status(request, `/insights/${SLUG}`)).toBe(404)
    await expect.poll(async () => (await request.get('/sitemap.xml')).text()).toContain(`/ru/insights/${SLUG}`)
    expect(await (await request.get('/sitemap.xml')).text()).not.toContain(`maze.uz/insights/${SLUG}`)
    await expect.poll(async () => (await request.get('/feed.xml')).text()).toContain(SLUG)

    await page.goto(`/ru/insights/${SLUG}`)
    await expect(page.locator('h1')).toHaveText(['Проверочная статья'])
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', new RegExp(`/ru/insights/${SLUG}$`))
    expect(await page.locator('link[hreflang]').evaluateAll((els) => els.map((e) => e.getAttribute('hreflang')).sort())).toEqual(['ru', 'uz', 'x-default'])

    // The answer, then the contents, whose links lead to the headings.
    const nav = page.getByRole('navigation', { name: 'Содержание' })
    await expect(nav.getByRole('link')).toHaveText(['Первый раздел', 'Второй раздел', 'Третий раздел'])
    const [answer, contents] = await Promise.all([page.getByText('Короткий ответ в начале.').boundingBox(), nav.boundingBox()])
    expect(answer!.y).toBeLessThan(contents!.y)
    for (const href of await nav.getByRole('link').evaluateAll((els) => els.map((e) => e.getAttribute('href')!))) {
      await expect(page.locator(`[id="${decodeURIComponent(href.slice(1))}"]`)).toHaveCount(1)
    }
    await expect(page.locator('main a[href="/ru/services/logo"]').first()).toBeVisible()

    // The Markdown twins read the store once a minute.
    await expect.poll(() => status(request, `/ru/insights/${SLUG}.md`), { timeout: 70_000, intervals: [2000] }).toBe(200)

    const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((s) => JSON.parse(s)).flatMap((x) => x['@graph'] ?? x)
    const article = ld.find((x) => x['@type'] === 'BlogPosting')
    expect(article).toMatchObject({ headline: 'Проверочная статья', author: { '@type': 'Organization' } })
    expect(ld.some((x) => x['@type'] === 'BreadcrumbList')).toBe(true)
  })

  test('taken back, its page is gone', async ({ request }) => {
    await request.patch(`/api/insights/${id}`, { headers: await headers(), data: { status: 'draft' } })
    await expect.poll(() => status(request, `/ru/insights/${SLUG}`)).toBe(404)
  })
})

test('the list of drafts to import fits the screen, phone or not', async ({ page }) => {
  test.skip(!LOCAL || !SECRET, 'needs a local server and its JWT_SECRET')
  await page.setExtraHTTPHeaders({ cookie: `${(await headers()).cookie}; maze_admin_lang=en` })
  // Answered here, so nothing is written.
  await page.route('**/api/insights/import?dry=1', (r) => r.fulfill({ json: { dry: true, posts: [
    { slug: 'one', added: true, name: 'Логотип, фирменный стиль и брендбук: в чём разница', languages: ['ru', 'uz'] },
  ] } }))
  await page.goto('/login/insights')
  await page.locator('input[type=file]').setInputFiles({ name: 'a.json', mimeType: 'application/json', buffer: Buffer.from('[]') })
  const panel = page.getByRole('dialog', { name: 'Import drafts' })
  await expect(panel.getByRole('button', { name: 'Add drafts' })).toBeInViewport({ ratio: 1 })
  const box = (await panel.boundingBox())!
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width)
})

test('choosing Published says it is not saved yet, and saves from there', async ({ page }) => {
  test.skip(!LOCAL || !SECRET, 'needs a local server and its JWT_SECRET')
  await page.setExtraHTTPHeaders({ cookie: `${(await headers()).cookie}; maze_admin_lang=en` })
  // Answered here, so nothing is written.
  let sent: { status?: string } = {}
  await page.route('**/api/insights', (r) => {
    if (r.request().method() !== 'POST') return r.fallback()
    sent = r.request().postDataJSON()
    return r.fulfill({ status: 201, json: {} })
  })
  await page.goto('/login/insights/new')
  await page.getByPlaceholder('why-we-rebrand').fill('e2e-unsaved')
  const publish = page.getByRole('button', { name: 'Publish now' })
  await expect(publish).toHaveCount(0)
  await page.getByRole('button', { name: 'Published', exact: true }).click()
  await expect(page.getByText('Not on the site yet')).toBeVisible()
  await expect(publish).toBeInViewport({ ratio: 1 })
  await publish.click()
  await expect.poll(() => sent.status).toBe('published')
})
