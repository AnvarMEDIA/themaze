import { test, expect, type Page, type Route } from '@playwright/test'
import { closedIn, judge, cleanPages, noPage, pathOf, sitemapPaths, type CheckResult, type PageFacts } from '../../lib/seoCheck'
import { robotsText } from '../../lib/robots'
import { NO_SEO, type SeoOwn, type SeoSettings } from '../../lib/seoSettings'
import { SEO_PAGES } from '../../lib/seoPages'
import { inSection } from '../../components/admin/sections'
import { SIGNED_IN, signIn } from './financeSession'

/** The five screens of the panel's SEO section. What they store is checked in seo-settings.spec. */

/** A page that is right in everything. */
const fine = (path: string): PageFacts => ({
  path, status: 200, redirected: false, title: `A title of its own for ${path}`, description: `${'A description that says what is on the page. '.repeat(2)}${path}`,
  h1: 1, canonical: path, lang: /^\/(ru|uz)/.exec(path)?.[1] ?? 'en', noindex: false, shareImage: true, schemaBroken: 0, imagesBare: 0,
  languages: Object.fromEntries((['en', 'ru', 'uz'] as const).map((l) => [l, `${l === 'en' ? '' : `/${l}`}${path.replace(/^\/(ru|uz)(?=\/|$)/, '').replace(/^\/$/, '')}` || '/'])),
  schema: ['Organization', 'BreadcrumbList', 'FAQPage'],
})
const site = (pages: PageFacts[], more: Partial<CheckResult> = {}): CheckResult => ({ at: '2027-01-01T00:00:00.000Z', pages, files: [], deadLinks: [], closedBots: [], ...more })
const three = (own: string) => [own || '/', `/ru${own}`, `/uz${own}`].map(fine)
const found = (r: CheckResult) => Object.fromEntries(judge(r).filter((v) => v.remarks.length).map((v) => [v.rule.id, v.remarks.map((m) => m.path)]))

test.describe('the rules of the check', () => {
  test.skip(({ isMobile }) => isMobile, 'pure functions: once is enough')

  test('a site that is right has no remarks', () => {
    const r = site([...three(''), ...three('/services/logo')])
    expect(found(r)).toEqual({})
    expect(cleanPages(r)).toBe(6)
  })

  test('each fault is found on its own page and by its own rule', () => {
    const broken = (change: Partial<PageFacts>) => found(site([...three(''), ...three('/about').map((p, i) => (i === 1 ? { ...p, ...change } : p))]))
    expect(broken({ noindex: true })).toEqual({ index: ['/ru/about'] })
    expect(broken({ canonical: '/about' })).toEqual({ canonical: ['/ru/about'] })
    expect(broken({ canonical: null })).toEqual({ canonical: ['/ru/about'] })
    expect(broken({ title: '' })).toEqual({ title: ['/ru/about'] })
    expect(broken({ title: 'т'.repeat(90) })).toEqual({ 'title-long': ['/ru/about'] })
    expect(broken({ title: fine('/about').title })).toEqual({ 'title-same': ['/about', '/ru/about'] })
    expect(broken({ description: '' })).toEqual({ description: ['/ru/about'] })
    expect(broken({ description: 'коротко' })).toEqual({ 'description-long': ['/ru/about'] })
    expect(broken({ h1: 0 })).toEqual({ h1: ['/ru/about'] })
    expect(broken({ h1: 2 })).toEqual({ h1: ['/ru/about'] })
    expect(broken({ imagesBare: 3 })).toEqual({ images: ['/ru/about'] })
    expect(broken({ shareImage: false })).toEqual({ share: ['/ru/about'] })
    expect(broken({ schemaBroken: 1 })).toEqual({ schema: ['/ru/about'] })
    expect(broken({ schema: ['Organization'] })).toEqual({ crumbs: ['/ru/about'] })
    expect(broken({ lang: 'en' })).toEqual({ languages: ['/ru/about'] })
    // A language that is not answered is seen from every page that names it.
    expect(broken({ languages: { ru: '/ru/about' } }).languages).toEqual(['/about', '/uz/about'])
  })

  test('a service without questions, a homepage without the studio, closed doors and dead links', () => {
    const service = three('/services/logo').map((p) => ({ ...p, schema: ['Service', 'BreadcrumbList'] }))
    expect(found(site(service))).toEqual({ faq: ['/services/logo', '/ru/services/logo', '/uz/services/logo'] })
    expect(found(site(three('').map((p) => ({ ...p, schema: ['WebSite'] })))).studio).toHaveLength(3)
    expect(found(site(three(''), { closedBots: ['oai-searchbot', 'gptbot'] }))).toEqual({ bots: ['/robots.txt'] })
    expect(found(site(three(''), { files: [{ path: '/llms.txt', status: 404, size: 0, ok: false }] }))).toEqual({ files: ['/llms.txt'] })
    const dead = site(three(''), { deadLinks: [{ to: '/gone', status: 404, from: ['/', '/ru'] }] })
    expect(found(dead)).toEqual({ links: ['/gone'] })
    expect(cleanPages(dead)).toBe(3)
  })

  test('a page that did not open gets that one remark, and an empty sitemap is a fault', () => {
    const r = site([...three(''), noPage('/old', 500), { ...fine('/moved'), redirected: true }])
    expect(found(r).open).toEqual(['/old', '/moved'])
    expect(Object.entries(found(r)).filter(([id, paths]) => id !== 'open' && paths.includes('/old'))).toEqual([])
    expect(found(site([]))).toEqual({ open: ['/sitemap.xml'] })
  })

  test('addresses are read from the sitemap, and closed crawlers from robots.txt', () => {
    expect(sitemapPaths('<url><loc>https://x.uz/</loc></url><url><loc>https://x.uz/ru/a%20b/</loc><image:image><image:loc>https://x.uz/i.png</image:loc></image:image></url><url><loc>https://x.uz/</loc></url>')).toEqual(['/', '/ru/a b'])
    expect(pathOf('/services?x=1#y')).toBe('/services')
    expect(closedIn('User-agent: A\nUser-agent: B\nDisallow: /\n\nUser-agent: *\nDisallow: /login/\n')).toEqual(['a', 'b'])
    expect(closedIn(robotsText('https://x.uz', []))).toEqual([])
    expect(closedIn(robotsText('https://x.uz', ['GPTBot']))).toContain('gptbot')
  })

  test('one section of the menu is lit at a time', () => {
    const at = (path: string) => ['/login', '/login/seo', '/login/seo/pages', '/login/seo/ai', '/login/projects'].filter((h) => inSection(path, h))
    expect(at('/login/seo')).toEqual(['/login/seo'])
    expect(at('/login/seo/pages')).toEqual(['/login/seo/pages'])
    expect(at('/login/projects/new')).toEqual(['/login/projects'])
    expect(at('/login')).toEqual(['/login'])
  })
})

test.describe('the screens', () => {
  test.skip(!SIGNED_IN, 'needs JWT_SECRET and a server on this machine')

  const own: SeoOwn = {
    texts: Object.fromEntries(SEO_PAGES.map(({ path }) => [path, Object.fromEntries((['en', 'ru', 'uz'] as const).map((l) => [l, { title: `${l} ${path || 'home'} | MAZE Studio`, description: `${l} description of ${path || 'home'}` }]))])) as SeoOwn['texts'],
    faq: { services: { en: [{ q: 'Own?', a: 'Own.' }], ru: [{ q: 'Первый?', a: 'Первый ответ.' }, { q: 'Второй?', a: 'Второй ответ.' }], uz: [{ q: 'Birinchi?', a: 'Javob.' }] } },
  }

  /** The settings as the server would keep them, without touching the real ones. */
  async function settings(page: Page, start: Partial<SeoSettings> = {}) {
    await signIn(page)
    const sent: Record<string, unknown>[] = []
    const state = { seo: { ...NO_SEO, ...start } as SeoSettings, sent, refuse: '' }
    await page.route('**/api/seo', async (r: Route) => {
      if (r.request().method() === 'GET') return r.fulfill({ json: { seo: state.seo, own } })
      if (state.refuse) return r.fulfill({ status: 400, json: { error: state.refuse } })
      const change = r.request().postDataJSON()
      sent.push(change)
      state.seo = { ...state.seo, ...(change.closedBots && { closedBots: change.closedBots }), ...(change.llms !== undefined && { llms: change.llms }), ...(change.code && { code: change.code }) }
      for (const [path, texts] of Object.entries(change.pages ?? {})) state.seo = { ...state.seo, pages: { ...state.seo.pages, [path]: { ...state.seo.pages[path], ...(texts as object) } } }
      for (const [path, lists] of Object.entries(change.faq ?? {})) state.seo = { ...state.seo, faq: { ...state.seo.faq, [path]: { ...state.seo.faq[path], ...(lists as object) } } }
      return r.fulfill({ json: { seo: state.seo } })
    })
    return state
  }

  test('a title is changed, seen as in search, and only what differs is sent', async ({ page, isMobile }) => {
    const { sent } = await settings(page)
    await page.goto('/login/seo/pages')
    await page.getByRole('navigation', { name: 'Страницы сайта' }).getByRole('button', { name: 'О нас' }).click()
    const title = page.getByLabel('Заголовок', { exact: false }).first()
    await expect(title).toHaveValue('ru about | MAZE Studio')
    await title.fill('О брендинговой студии в Ташкенте')
    await expect(page.locator('[data-preview=title]')).toHaveText('О брендинговой студии в Ташкенте | MAZE Studio')
    await page.getByRole('button', { name: 'Сохранить' }).click()
    await expect(page.getByRole('region', { name: 'Несохранённые изменения' })).toHaveCount(0)
    expect(sent).toEqual([{ pages: { about: { ru: { title: 'О брендинговой студии в Ташкенте', description: '' } } } }])

    // Going back to the site's own text stores nothing of it.
    await page.getByRole('button', { name: 'Вернуть текст сайта' }).click()
    await page.getByRole('button', { name: 'Сохранить' }).click()
    await expect(page.getByRole('region', { name: 'Несохранённые изменения' })).toHaveCount(0)
    expect(sent[1]).toEqual({ pages: { about: { ru: { title: '', description: '' } } } })
    if (isMobile) {
      await page.getByRole('button', { name: 'Все страницы' }).click()
      await expect(page.getByRole('navigation', { name: 'Страницы сайта' })).toBeVisible()
    }
  })

  test('the check leads to the very page and language', async ({ page }) => {
    await settings(page)
    await page.goto('/login/seo/pages?page=services%2Flogo&lang=uz')
    await expect(page.getByRole('heading', { name: 'Логотип' })).toBeVisible()
    await expect(page.getByLabel('Заголовок', { exact: false }).first()).toHaveValue('uz services/logo | MAZE Studio')
    await page.goto('/login/seo/answers?page=services&lang=en')
    await expect(page.getByLabel('Вопрос 1', { exact: true })).toHaveValue('Own?')
  })

  test('questions are added, moved and removed; half a question is not saved', async ({ page }) => {
    const { sent } = await settings(page)
    await page.goto('/login/seo/answers?page=services')
    await page.getByRole('button', { name: 'Ниже' }).first().click()
    await expect(page.getByLabel('Вопрос 1', { exact: true })).toHaveValue('Второй?')
    await page.getByRole('button', { name: 'Добавить вопрос' }).click()
    await page.getByLabel('Вопрос 3', { exact: true }).fill('Третий?')
    await page.getByRole('button', { name: 'Сохранить' }).click()
    await expect(page.getByText('Есть вопрос без ответа')).toBeVisible()
    expect(sent).toEqual([])
    await page.getByLabel('Ответ', { exact: false }).nth(2).fill('Третий ответ.')
    await page.getByRole('button', { name: 'Сохранить' }).click()
    await expect(page.getByRole('region', { name: 'Несохранённые изменения' })).toHaveCount(0)
    expect(sent).toEqual([{ faq: { services: { ru: [{ q: 'Второй?', a: 'Второй ответ.' }, { q: 'Первый?', a: 'Первый ответ.' }, { q: 'Третий?', a: 'Третий ответ.' }] } } }])
    await page.getByRole('button', { name: 'Вернуть 2 вопроса сайта' }).click()
    await page.getByRole('button', { name: 'Сохранить' }).click()
    await expect.poll(() => sent[1]).toEqual({ faq: { services: { ru: null } } })
  })

  test('a crawler is closed at once, and opens again when the server refuses', async ({ page }) => {
    const state = await settings(page)
    await page.goto('/login/seo/ai')
    const gpt = page.getByRole('switch', { name: 'Впускать GPTBot' })
    await expect(gpt).toBeChecked()
    await gpt.click()
    await page.getByRole('switch', { name: 'Впускать ClaudeBot' }).click()
    await expect.poll(() => state.sent.at(-1)).toEqual({ closedBots: ['GPTBot', 'ClaudeBot'] })
    await expect(gpt).not.toBeChecked()
    state.refuse = 'Хранилище не отвечает'
    await page.getByRole('switch', { name: 'Впускать CCBot' }).click()
    await expect(page.getByText('Хранилище не отвечает')).toBeVisible()
    await expect(page.getByRole('switch', { name: 'Впускать CCBot' })).toBeChecked()
    await expect(gpt).not.toBeChecked()
  })

  test('code with a mistake cannot be saved; the switch sends what is stored, not what is being typed', async ({ page }) => {
    const { sent } = await settings(page, { code: { on: false, head: '<meta name="a" content="b">', bodyStart: '', bodyEnd: '' } })
    await page.goto('/login/seo/code')
    const head = page.getByLabel('Head', { exact: false }).first()
    await expect(head).toHaveValue('<meta name="a" content="b">')
    await head.fill('<meta name="a" content="b">\n<script>x()')
    await expect(page.getByText('Строка 2.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Сохранить и включить' })).toBeDisabled()
    await page.getByRole('switch', { name: 'Код стоит на сайте' }).click()
    await expect.poll(() => sent).toEqual([{ code: { on: true, head: '<meta name="a" content="b">', bodyStart: '', bodyEnd: '' } }])
    await expect(head).toHaveValue('<meta name="a" content="b">\n<script>x()')
    await head.fill('<meta name="c" content="d">')
    await page.getByRole('button', { name: 'Сохранить', exact: true }).click()
    await expect.poll(() => sent[1]).toEqual({ code: { on: true, head: '<meta name="c" content="d">', bodyStart: '', bodyEnd: '' } })
    // Emptied, it is off: nothing is left to carry.
    await head.fill('')
    await page.getByRole('button', { name: 'Сохранить', exact: true }).click()
    await expect.poll(() => sent[2]).toEqual({ code: { on: false, head: '', bodyStart: '', bodyEnd: '' } })
  })

  test('the whole site is read, and what is wrong is named with the way to fix it', async ({ page, isMobile }) => {
    test.skip(isMobile, 'reads every page: once is enough')
    test.setTimeout(90_000)
    await settings(page)
    // One page is spoiled on the way to the check.
    await page.route('**/ru/about', async (r) => {
      if (r.request().resourceType() !== 'fetch') return r.continue()
      const res = await r.fetch()
      await r.fulfill({ response: res, body: (await res.text()).replace(/<meta name="description"[^>]*>/, '') })
    })
    await page.goto('/login/seo')
    await page.getByRole('button', { name: 'Проверить сайт' }).first().click()
    await expect(page.getByRole('button', { name: 'Проверить снова' })).toBeVisible({ timeout: 80_000 })
    const row = page.locator('details', { hasText: 'У всех страниц есть описание' })
    await expect(row.locator('summary')).toContainText('1')
    await row.locator('summary').click()
    await expect(row.getByRole('link', { name: '/ru/about' })).toBeVisible()
    await expect(row.getByRole('link', { name: 'Исправить' })).toHaveAttribute('href', '/login/seo/pages?page=about&lang=ru')
    // The rest of the site is in order, and the result is still here on the next visit.
    await expect(page.locator('details', { hasText: 'Ссылки ведут' }).locator('summary')).toContainText('в порядке')
    await expect(page.locator('details', { hasText: 'Языки ссылаются' }).locator('summary')).toContainText('в порядке')
    await page.reload()
    await expect(page.getByRole('button', { name: 'Проверить снова' })).toBeVisible()
  })

  test('without the settings the screens say so and offer to try again', async ({ page }) => {
    await signIn(page)
    let down = true
    await page.route('**/api/seo', (r) => (down ? r.fulfill({ status: 503, json: { error: 'x' } }) : r.fulfill({ json: { seo: NO_SEO, own } })))
    for (const path of ['pages', 'answers', 'ai', 'code']) {
      down = true
      await page.goto(`/login/seo/${path}`)
      await expect(page.getByText('Настройки не загрузились')).toBeVisible()
      down = false
      await page.getByRole('button', { name: 'Повторить' }).click()
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    }
  })
})
