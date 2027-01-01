import { test, expect, type Page, type Route } from '@playwright/test'
import { createRequire } from 'node:module'
import { judge, type factsOf, shareWord, type CheckResult, type PageFacts } from '../../lib/seoCheck'
import { changeOf, count, descriptionWhy, doubts, fitTitle, plan, projectPatch, proposalsOf, shorten, shutOut, splitPath, takenTitles, undoOf, uzbek, type FaqJob, type Job, type Proposal, type TextJob } from '../../lib/seoImprove'
import { fitDescription } from '../../lib/seo'
import { AskSchema } from '../../lib/seoWriter'
import { projectMetaDescription } from '../../lib/projectMeta'
import { NO_SEO, type SeoOwn, type SeoSettings } from '../../lib/seoSettings'
import { SEO_PAGES } from '../../lib/seoPages'
import { SeoChangeSchema } from '../../lib/validation'
import type { Project } from '../../lib/types'
import { SIGNED_IN, signIn } from './financeSession'

/**
 * The button "Improve SEO": what it finds, what it proposes, what reaches the
 * site and how it is taken back. Nobody is asked for texts here: the writer
 * is replaced by made-up answers, no request is paid for.
 */

const good = (path: string, more: Partial<PageFacts> = {}): PageFacts => ({
  path, status: 200, redirected: false, title: `A title of its own for ${path} | MAZE Studio`.slice(0, 60),
  description: `A whole description of ${path} that says what is on the page, who it is for and what to do next, in full sentences.`,
  h1: 1, canonical: path, lang: splitPath(path).lang, languages: {}, noindex: false, shareImage: true, schema: ['FAQPage', 'BreadcrumbList', 'Organization'], schemaBroken: 0, imagesBare: 0, ...more,
})
const check = (pages: PageFacts[]): CheckResult => ({ at: '2027-01-01T00:00:00.000Z', pages, files: [], deadLinks: [], closedBots: [] })
const at = (own: string) => (own ? [`/${own}`, `/ru/${own}`, `/uz/${own}`] : ['/', '/ru', '/uz'])
const NO_OWN: SeoOwn = { texts: {}, faq: {} }
/** The check reads pages with the browser's own parser, so its code is taken to a browser. esbuild comes with tsx. */
const bundle = (file: string, name: string): string => createRequire(require.resolve('tsx/package.json'))('esbuild')
  .buildSync({ entryPoints: [file], bundle: true, write: false, format: 'iife', globalName: name, tsconfig: 'tsconfig.json', define: { 'process.env.NEXT_PUBLIC_SITE_URL': 'undefined', 'process.env': '{}' } }).outputFiles[0].text

const project = { id: 'p1', slug: 'axelus', title: 'Axelus' } as Project

test.describe('what the button decides by itself', () => {
  test.skip(({ isMobile }) => isMobile, 'pure functions: once is enough')

  test('it finds texts that are missing, cut, too long, too short or repeated, the front page first', () => {
    const jobs = plan(check([
      good('/ru/portfolio/axelus', { description: 'Axelus делает мебель для кухни. Кейс MAZE Studio — брендинговой и дизайн-студии из…' }),
      good('/legal/terms', { description: 'Short.' }),
      good('/ru/about', { title: 'О студии', description: '' }),
      good('/insights/an-article', { title: '' }),
      good('/', { title: `${'Long '.repeat(14)}| MAZE Studio` }),
      good('/contact', { title: good('/').title }), good('/brief', { title: good('/').title }),
    ]), NO_SEO, NO_OWN, [project]).filter((j): j is TextJob => j.kind === 'text')
    expect(jobs.map((j) => [j.target.path, j.spots.map((s) => `${s.lang} ${s.field} ${s.why}`)])).toEqual([
      ['', ['en title long']],
      ['about', ['ru title short', 'ru description none']],
      // Two pages with one title: one of them keeps it.
      ['brief', ['en title same']],
      ['portfolio/axelus', ['ru description cut']],
    ])
    expect(jobs[3].target).toEqual({ path: 'portfolio/axelus', project: 'p1', name: 'Axelus' })
  })

  test('it asks for answers where a page has none, and leaves alone what was hidden on purpose', () => {
    const bare = { schema: ['BreadcrumbList'] }
    const pages = check([...at('').map((p) => good(p, bare)), ...at('services/logo').map((p) => good(p)), ...at('about').map((p) => good(p, bare)), ...at('contact').map((p) => good(p, bare))])
    const seo: SeoSettings = { ...NO_SEO, faq: { about: { en: [], ru: [], uz: [] }, contact: { ru: [{ q: 'Где вы?', a: 'В Ташкенте.' }] } } }
    const jobs = plan(pages, seo, NO_OWN, []).filter((j): j is FaqJob => j.kind === 'faq')
    expect(jobs).toEqual([
      { kind: 'faq', target: { path: '' }, langs: ['en', 'ru', 'uz'], given: {} },
      // Written in one language: the others are to say the same.
      { kind: 'faq', target: { path: 'contact' }, langs: ['en', 'uz'], given: { ru: [{ q: 'Где вы?', a: 'В Ташкенте.' }] } },
    ])
    expect(shutOut(['GPTBot', 'OAI-SearchBot'])).toEqual(['OAI-SearchBot'])
  })

  test('a text comes out whole and in its length', () => {
    expect(fitTitle('Logo design in Tashkent for restaurants and hotels of Uzbekistan')).toBe('Logo design in Tashkent')
    expect(fitTitle('Фирменный стиль для сети кофеен, Ташкент')).toBe('Фирменный стиль для сети кофеен, Ташкент')
    const two = `${'Первое предложение говорит главное о странице и о том, для кого она сделана, простыми словами. '}${'Второе '.repeat(14)}конец.`
    expect(fitDescription(two)).toBe('Первое предложение говорит главное о странице и о том, для кого она сделана, простыми словами.')
    expect(fitDescription('MAZE Studio сделала логотип и меню для ресторана в Ташкенте. Гости каждый день видят новый знак на фасаде, в меню и на упаковке, и это только начало большой работы.')).toBe('MAZE Studio сделала логотип и меню для ресторана в Ташкенте. Гости каждый день видят новый знак на фасаде, в меню и на упаковке.')
    expect(uzbek("O'zbekiston bo`yicha san'at")).toBe('Oʻzbekiston boʻyicha sanʼat')
    expect(descriptionWhy('Оборвано на…')).toBe('cut')
    // Without a writer: a cut that helps, and nothing where it does not.
    expect(shorten({ lang: 'ru', field: 'description', why: 'long', now: two })).toBe(fitDescription(two))
    expect(shorten({ lang: 'ru', field: 'description', why: 'short', now: 'Мало.' })).toBeNull()
    expect(shorten({ lang: 'en', field: 'title', why: 'long', now: 'Logo design in Tashkent for restaurants, hotels and cafes of Uzbekistan | MAZE Studio' })).toBe('Logo design in Tashkent for restaurants')
  })

  test('a number or a promise the page does not have is pointed at', () => {
    const page = 'Студия работает с 2019 года. Сделано 1 200 упаковок. Гарантийный талон в коробке.'
    expect(doubts('С 2019 года, 1200 упаковок', page, 'ru')).toBeNull()
    expect(doubts('Более 300 проектов', page, 'ru')?.[1]).toBe('Проверьте: на странице нет числа 300')
    expect(doubts('Лучшая студия Ташкента', page, 'ru')?.[1]).toContain('Лучшая')
    expect(doubts('The best studio', 'The best practice', 'en')).toBeNull()
    expect(doubts('Eng yaxshi studiya', 'Studiya', 'uz')).not.toBeNull()
  })

  test('short texts come ticked, doubtful ones and answers do not', () => {
    const job: Job = { kind: 'text', target: { path: 'about' }, spots: [{ lang: 'ru', field: 'title', why: 'short', now: 'О нас' }, { lang: 'ru', field: 'description', why: 'none', now: '' }, { lang: 'en', field: 'title', why: 'short', now: 'About the studio | MAZE Studio' }] }
    const list = proposalsOf(job, { kind: 'text', texts: [
      { lang: 'ru', field: 'title', text: 'Брендинговая студия в Ташкенте' },
      { lang: 'ru', field: 'description', text: 'Более 300 проектов.', doubt: ['a', 'б'] },
      // The same as it was: nothing to propose.
      { lang: 'en', field: 'title', text: 'About the studio' },
    ] })
    expect(list.map((p) => [p.id, p.on])).toEqual([['about|ru|title', true], ['about|ru|description', false]])
    expect(proposalsOf({ kind: 'faq', target: { path: '' }, langs: ['ru'], given: {} }, { kind: 'faq', lists: { ru: [{ q: 'А?', a: 'Б.' }], en: [{ q: 'A?', a: 'B.' }] } })).toMatchObject([{ id: 'faq|', on: false, lists: { ru: [{ q: 'А?', a: 'Б.' }] } }])
    expect(takenTitles(check([good('/ru/about', { title: 'О нас | MAZE Studio' }), good('/ru/brief', { title: 'Бриф | MAZE Studio' }), good('/brief')]), 'about', ['ru'])).toEqual(['Бриф'])
  })

  const text = (path: string, lang: 'en' | 'ru' | 'uz', field: 'title' | 'description', next: string, id?: string): Proposal =>
    ({ kind: 'text', id: `${path}|${lang}|${field}`, on: true, target: { path, ...(id ? { project: id } : {}) }, spot: { lang, field, why: 'long', now: '' }, next })

  test('what was ticked is one change the server takes, and the way back is exact', () => {
    const seo: SeoSettings = { ...NO_SEO, pages: { about: { ru: { description: 'Прежнее описание' } } }, closedBots: ['GPTBot', 'OAI-SearchBot'] }
    const own: SeoOwn = { texts: { contact: { en: { title: 'Contact | MAZE Studio', description: 'Own.' } } as SeoOwn['texts'][string] }, faq: {} }
    const chosen: Proposal[] = [
      text('about', 'ru', 'title', ' Новый заголовок '), text('contact', 'en', 'title', 'Contact'),
      { kind: 'faq', id: 'faq|', on: true, target: { path: '' }, lists: { ru: [{ q: 'А?', a: 'Б.' }, { q: 'Без ответа?', a: ' ' }], en: [] } },
      { kind: 'bots', id: 'bots', on: true, bots: ['OAI-SearchBot'] },
      text('portfolio/axelus', 'ru', 'description', 'Описание кейса', 'p1'),
    ]
    const { change, applied } = changeOf(chosen, seo, own, [{ ...project, metaDescriptionRu: 'Было' }], 'now')
    expect(change).toEqual({
      // The description nobody touched goes along as it is; the site's own text is stored as "its own".
      pages: { about: { ru: { title: 'Новый заголовок', description: 'Прежнее описание' } }, contact: { en: { title: '', description: '' } } },
      faq: { '': { ru: [{ q: 'А?', a: 'Б.' }] } },
      closedBots: ['GPTBot'],
    })
    expect(SeoChangeSchema.safeParse(change).success).toBe(true)
    expect(applied.projects).toEqual([{ id: 'p1', lang: 'ru', field: 'description', was: 'Было', set: 'Описание кейса' }])
    expect(count(applied)).toBe(5)

    const stored: SeoSettings = { ...seo, pages: { about: { ru: { title: 'Новый заголовок', description: 'Прежнее описание' } } }, faq: { '': { ru: [{ q: 'А?', a: 'Б.' }] } }, closedBots: ['GPTBot'] }
    const back = undoOf(applied, stored)
    expect(back).toEqual({ pages: { about: { ru: { title: '', description: 'Прежнее описание' } }, contact: { en: { title: '', description: '' } } }, faq: { '': { ru: null } }, closedBots: ['GPTBot', 'OAI-SearchBot'] })
    expect(SeoChangeSchema.safeParse(back).success).toBe(true)
    // Somebody has written their own since: theirs stays.
    expect(undoOf(applied, { ...stored, pages: { about: { ru: { title: 'Чужой' } } }, faq: { '': { ru: [] } } })).toEqual({ pages: { contact: { en: { title: '', description: '' } } }, closedBots: ['GPTBot', 'OAI-SearchBot'] })
  })

  test('an Uzbek text of a case goes with the Uzbek the page shows, others go alone', () => {
    const p = { ...project, titleUz: 'Axelus', shortDescriptionUz: 'Oshxona mebeli', descriptionUz: 'Matn', servicesUz: ['Logotip'] } as Project
    expect(projectPatch(p, [{ lang: 'ru', field: 'title', to: 'Новый' }])).toEqual({ metaTitleRu: 'Новый' })
    expect(projectPatch(p, [{ lang: 'uz', field: 'title', to: 'Yangi' }])).toEqual({ titleUz: 'Axelus', shortDescriptionUz: 'Oshxona mebeli', descriptionUz: 'Matn', servicesUz: ['Logotip'], resultsUz: '', metaTitleUz: 'Yangi', metaDescriptionUz: '' })
  })

  test('the writer is asked only about pages of this site', () => {
    const ask = (path: string) => AskSchema.safeParse({ kind: 'text', path, pages: [{ lang: 'ru', text: 'Текст' }], spots: [{ lang: 'ru', field: 'title', why: 'long', now: '' }], taken: [] }).success
    expect([ask(''), ask('services/logo'), ask('portfolio/axelus'), ask('../etc'), ask('https://example.com')]).toEqual([true, true, true, false, false])
  })

  test('a description of a case ends with a sentence, in every language and at any length', () => {
    for (const n of [20, 60, 85, 95, 110, 125, 140, 150, 158]) for (const l of ['en', 'ru', 'uz']) {
      const line = 'слово '.repeat(40).slice(0, n).trim()
      const d = projectMetaDescription({ title: 'Axelus', client: 'Axelus', categories: ['branding'], shortDescription: line, shortDescriptionRu: line, shortDescriptionUz: line } as Project, l)
      expect(d.length, `${l} ${n}`).toBeLessThanOrEqual(160)
      expect(d, `${l} ${n}`).toMatch(/\.$/)
      expect(d, `${l} ${n}`).not.toContain('…')
    }
  })
})

test.describe('the rules taken from the open tools', () => {
  test.skip(({ isMobile }) => isMobile, 'once is enough')

  test('each finds its own fault, and a page that is right has none', async ({ page }) => {
    const html = (body: string, head = '') => `<!doctype html><html lang="ru"><head><title>Дизайн логотипа в Ташкенте</title><meta name="description" content="Логотип для компании: что входит, как идёт работа и что вы получаете в конце. Студия в Ташкенте.">${head}</head><body>${body}</body></html>`
    const ld = (data: object) => `<script type="application/ld+json">${JSON.stringify(data)}</script>`
    const answer = (text: string) => ({ '@type': 'FAQPage', mainEntity: [{ '@type': 'Question', name: 'Сколько вариантов?', acceptedAnswer: { '@type': 'Answer', text } }] })
    const cases: Record<string, string> = {
      right: html(`<h1>Логотип для вашей компании</h1><h2>Как</h2><h3>Шаг</h3><h2>Ещё</h2>${ld(answer('MAZE Studio показывает три варианта логотипа, из которых вы выбираете один.'))}`),
      topic: html('<h1>Давайте знакомиться</h1>'),
      outline: html('<h1>Логотип</h1><h2>Как</h2><h4>Шаг</h4>'),
      'schema-gaps': html(`<h1>Логотип</h1>${ld({ '@type': 'Article', author: { '@type': 'Organization', name: 'Студия' } })}`),
      answers: html(`<h1>Логотип</h1>${ld(answer('Да.'))}`),
      quote: html('<h1>Логотип</h1>', '<meta name="robots" content="index, nosnippet">'),
      secure: html('<h1>Логотип</h1><a href="http://example.com/">туда</a>'),
      'description-cut': html('<h1>Логотип</h1>').replace('Студия в Ташкенте.', 'Студия в…'),
    }
    await page.goto('about:blank')
    await page.addScriptTag({ content: bundle('lib/seoCheck.ts', 'CHECK') })
    const read = (body: string) => page.evaluate((h) => (window as unknown as { CHECK: { factsOf: typeof factsOf } }).CHECK.factsOf('/ru/services/logo', 200, false, new DOMParser().parseFromString(h, 'text/html')).facts, body)
    const mine = ['topic', 'outline', 'schema-gaps', 'answers', 'quote', 'secure', 'description-cut', 'orphans']
    for (const [name, body] of Object.entries(cases)) {
      const facts = await read(body)
      const found = judge(check([{ ...facts, inbound: 1 }])).filter((v) => v.remarks.length && mine.includes(v.rule.id)).map((v) => v.rule.id)
      expect(found, name).toEqual(name === 'right' ? [] : [name])
    }
    expect(judge(check([good('/', { inbound: 0 })])).find((v) => v.rule.id === 'orphans')!.remarks).toHaveLength(1)
    // A check kept from before these rules says nothing about them.
    expect(judge(check([good('/')])).filter((v) => mine.includes(v.rule.id)).flatMap((v) => v.remarks)).toEqual([])
    expect([shareWord('Контакты студии', 'Контакт: расскажите'), shareWord('UI/UX — портфолио', 'UI/UX — наши работы'), shareWord('Логотип', 'О нас')]).toEqual([true, true, false])
  })
})

test.describe('the button itself', () => {
  test.skip(!SIGNED_IN, 'needs JWT_SECRET and a server on this machine')

  const own: SeoOwn = {
    texts: Object.fromEntries(SEO_PAGES.map(({ path }) => [path, Object.fromEntries((['en', 'ru', 'uz'] as const).map((l) => [l, { title: `${l} ${path || 'home'} | MAZE Studio`, description: '' }]))])) as SeoOwn['texts'],
    faq: {},
  }
  const LONG = 'Контакты: брендинговое агентство в Ташкенте для компаний всего Узбекистана | MAZE Studio'
  const CUT = 'Axelus делает мебель для кухни. Кейс MAZE Studio — брендинговой и дизайн-студии из…'
  /** A small site of made-up pages, so the whole way takes a second. */
  const SITE: Record<string, { title: string; description: string; faq?: boolean }> = {
    '/ru/contact': { title: LONG, description: good('/ru/contact').description, faq: true },
    '/ru/about': { title: 'О студии брендинга в Ташкенте | MAZE Studio', description: good('/ru/about').description },
    '/ru/portfolio/axelus': { title: 'Axelus — фирменный стиль | MAZE Studio', description: CUT, faq: true },
  }

  async function panel(page: Page, writer: (body: Record<string, any>, r: Route) => object | Promise<unknown>) {
    await signIn(page)
    const state = { seo: { ...NO_SEO } as SeoSettings, projects: [{ ...project, titleUz: 'Axelus', metaDescriptionRu: '' }] as Project[], puts: [] as any[], patches: [] as any[], asked: [] as any[] }
    await page.route('**/api/seo', (r) => {
      if (r.request().method() === 'PUT') {
        const c = r.request().postDataJSON(); state.puts.push(c)
        for (const [path, by] of Object.entries(c.pages ?? {})) state.seo = { ...state.seo, pages: { ...state.seo.pages, [path]: { ...state.seo.pages[path], ...(by as object) } } }
        for (const [path, by] of Object.entries(c.faq ?? {})) state.seo = { ...state.seo, faq: { ...state.seo.faq, [path]: { ...state.seo.faq[path], ...(by as object) } } }
      }
      return r.fulfill({ json: { seo: state.seo, own } })
    })
    await page.route('**/api/portfolio', (r) => r.fulfill({ json: state.projects }))
    await page.route('**/api/portfolio/p1', (r) => {
      const c = r.request().postDataJSON(); state.patches.push(c)
      state.projects = [{ ...state.projects[0], ...c }]
      return r.fulfill({ json: state.projects[0] })
    })
    await page.route('**/api/seo-improve', async (r) => {
      const body = r.request().postDataJSON(); state.asked.push(body)
      const answer = await writer(body, r)
      if (answer) await r.fulfill({ json: answer })
    })
    await page.route('**/sitemap.xml', (r) => r.fulfill({ contentType: 'application/xml', body: `<urlset>${Object.keys(SITE).map((p) => `<url><loc>http://x${p}</loc></url>`).join('')}</urlset>` }))
    for (const [path, p] of Object.entries(SITE)) await page.route(`**${path}`, (r) => r.request().resourceType() !== 'fetch' ? r.continue() : r.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: `<html lang="ru"><head><title>${p.title}</title><meta name="description" content="${p.description}"><link rel="canonical" href="http://x${path}"></head><body><nav>Меню</nav><main><h1>${p.title}</h1><p>Студия работает</p><p>с 2019 года.</p><form>Форма</form></main>${p.faq ? '<script type="application/ld+json">{"@type":"FAQPage","mainEntity":[]}</script>' : ''}</body></html>`,
    }))
    await page.goto('/login/seo')
    return state
  }
  const wand = (page: Page) => page.getByRole('region', { name: 'Улучшить SEO' })
  const WRITTEN = { '/contact': 'Контакты студии брендинга в Ташкенте', axelus: 'MAZE Studio из Ташкента сделала для мебельной компании Axelus фирменный стиль: логотип, цвета и оформление, по которым узнают её кухни.' }
  const answers = (b: Record<string, any>) => b.kind === 'faq'
    ? { kind: 'faq', lists: { ru: [{ q: 'Чем занимается MAZE Studio?', a: 'MAZE Studio делает логотипы и фирменный стиль в Ташкенте.' }, { q: 'Лишний вопрос?', a: 'Лишний ответ.' }] } }
    : { kind: 'text', texts: b.spots.map((s: any) => ({ ...s, text: s.field === 'title' ? WRITTEN['/contact'] : WRITTEN.axelus })) }

  test('it finds, proposes, applies what is ticked, and takes it back', async ({ page }) => {
    const state = await panel(page, answers)
    await wand(page).getByRole('button', { name: 'Улучшить SEO' }).click()
    await expect(wand(page).getByRole('heading', { name: '3 предложения' })).toBeVisible({ timeout: 15_000 })

    // The page is read as text, without its menu and form; blocks do not run together.
    const contact = state.asked.find((b) => b.path === 'contact')
    expect(contact.pages).toEqual([{ lang: 'ru', text: `${LONG}\nСтудия работает\nс 2019 года.` }])
    expect(contact.spots).toEqual([{ lang: 'ru', field: 'title', why: 'long', now: LONG }])
    expect(contact.taken).toEqual(['О студии брендинга в Ташкенте', 'Axelus — фирменный стиль'])
    // Finding and writing have changed nothing.
    expect([state.puts, state.patches]).toEqual([[], []])

    const title = page.getByRole('checkbox', { name: 'Заголовок, RU, Контакты' }), faq = page.getByRole('checkbox', { name: 'Вопросы и ответы, О нас' })
    await expect(title).toBeChecked()
    await expect(faq).not.toBeChecked()
    await expect(page.getByText(LONG)).toBeVisible()
    await page.getByText('На русском').click()
    await page.getByLabel('Вопрос 1', { exact: true }).fill('Чем занимается студия MAZE?')
    await page.getByRole('button', { name: 'Убрать вопрос' }).last().click()
    await faq.check()

    // It waits for the next visit, with the corrections.
    await page.reload()
    await expect(faq).toBeChecked()
    const apply = page.getByRole('region', { name: 'Применить предложения' })
    await expect(apply).toContainText('Отмечено 3 из 3')
    await apply.getByRole('button', { name: 'Применить' }).click()
    await expect(wand(page).getByRole('button', { name: /Вернуть как было/ })).toBeVisible()
    expect(state.puts).toEqual([{
      pages: { contact: { ru: { title: WRITTEN['/contact'], description: '' } } },
      faq: { about: { ru: [{ q: 'Чем занимается студия MAZE?', a: 'MAZE Studio делает логотипы и фирменный стиль в Ташкенте.' }] } },
    }])
    expect(state.patches).toEqual([{ metaDescriptionRu: WRITTEN.axelus }])
    await expect(apply).toHaveCount(0)

    await wand(page).getByRole('button', { name: /Вернуть как было/ }).click()
    await expect(page.getByText('Всё как было')).toBeVisible()
    await expect(wand(page).getByRole('button', { name: /Вернуть как было/ })).toHaveCount(0)
    expect(state.puts[1]).toEqual({ pages: { contact: { ru: { title: '', description: '' } } }, faq: { about: { ru: null } } })
    expect(state.patches[1]).toEqual({ metaDescriptionRu: '' })
  })

  test('a doubtful text is unticked and says why; a tick taken off leaves the site alone', async ({ page }) => {
    const state = await panel(page, (b) => b.kind === 'faq' ? { kind: 'faq', lists: {} } : { kind: 'text', texts: b.spots.map((s: any) => ({ ...s, text: `Более 300 проектов ${b.path}`, ...(b.path === 'contact' ? { doubt: ['x', 'Проверьте: на странице нет числа 300'] } : {}) })) })
    await wand(page).getByRole('button', { name: 'Улучшить SEO' }).click()
    await expect(page.getByText('Проверьте: на странице нет числа 300')).toBeVisible({ timeout: 15_000 })
    await expect(page.getByRole('checkbox', { name: 'Заголовок, RU, Контакты' })).not.toBeChecked()
    await page.getByRole('checkbox', { name: 'Описание, RU, Axelus' }).uncheck()
    await expect(page.getByRole('button', { name: 'Применить' })).toBeDisabled()
    await page.getByRole('button', { name: 'Убрать список' }).click()
    await expect(page.getByText('Проверьте: на странице нет числа 300')).toHaveCount(0)
    expect([state.puts, state.patches]).toEqual([[], []])
  })

  test('without Claude it still offers what cutting can fix, and says what is missing', async ({ page }) => {
    const state = await panel(page, (_, r) => r.fulfill({ status: 503, json: { error: 'Claude не подключён: нет ANTHROPIC_API_KEY.', noKey: true } }).then(() => null))
    await wand(page).getByRole('button', { name: 'Улучшить SEO' }).click()
    await expect(wand(page).getByRole('alert')).toContainText('Claude не подключён', { timeout: 15_000 })
    await expect(page.getByLabel('Станет').first()).toHaveValue('Контакты: брендинговое агентство в Ташкенте')
    await expect(wand(page).getByRole('button', { name: /Написать ещё для/ })).toBeVisible()
    expect(state.puts).toEqual([])
  })

  test('a failure on the way keeps what was written and can be continued', async ({ page }) => {
    let down = true
    const state = await panel(page, (b, r) => (down && b.path === 'contact' ? r.fulfill({ status: 502, json: { error: 'Claude ответил ошибкой (529)' } }).then(() => null) : answers(b)))
    await wand(page).getByRole('button', { name: 'Улучшить SEO' }).click()
    await expect(wand(page).getByRole('alert')).toContainText('Claude ответил ошибкой (529)', { timeout: 15_000 })
    await expect(wand(page).getByRole('heading', { name: '2 предложения' })).toBeVisible()
    down = false
    await wand(page).getByRole('button', { name: 'Написать ещё для 1 страницы' }).click()
    await expect(wand(page).getByRole('heading', { name: '3 предложения' })).toBeVisible()
    await expect(wand(page).getByRole('alert')).toHaveCount(0)
    // Nobody is asked twice about the same page.
    expect(state.asked.map((b) => b.path).sort()).toEqual(['about', 'contact', 'contact', 'portfolio/axelus'])
  })

  test('in English too, and nobody signed out gets a text written', async ({ page, request }) => {
    await panel(page, answers)
    await page.context().addCookies([{ name: 'maze_admin_lang', value: 'en', url: new URL(page.url()).origin }])
    await page.reload()
    await page.getByRole('region', { name: 'Improve SEO' }).getByRole('button', { name: 'Improve SEO' }).click()
    await expect(page.getByRole('heading', { name: '3 proposals' })).toBeVisible({ timeout: 15_000 })
    await expect(page.getByRole('region', { name: 'Apply the proposals' })).toContainText('2 of 3 ticked')
    expect((await request.post('/api/seo-improve', { data: {}, headers: { cookie: '' } })).status()).toBe(401)
  })
})
