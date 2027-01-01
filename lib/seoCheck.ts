import type { Two } from './admin/lang'
import { AI_BOTS } from './aiBots'
import { DESCRIPTION_GOOD, TITLE_GOOD } from './seoSettings'

/**
 * The check of the whole site on /login/seo. The browser opens every address
 * of sitemap.xml the way a search robot gets it, `factsOf` takes from the HTML
 * what search reads there, and `judge` says what is wrong and on which pages.
 *
 * Nothing is guessed: each rule is a fact about the page, and a page that
 * breaks none has no remarks. There is no mark out of a hundred.
 */

export interface PageFacts {
  path: string
  /** 0: no answer at all. */
  status: number
  redirected: boolean
  title: string
  description: string
  h1: number
  /** The path its canonical names, null without one. */
  canonical: string | null
  /** hreflang → path. */
  languages: Record<string, string>
  lang: string
  noindex: boolean
  shareImage: boolean
  /** Types of schema.org data, nested ones too. */
  schema: string[]
  /** Blocks of such data that cannot be read. */
  schemaBroken: number
  /** Pictures without an `alt` attribute at all; an empty one says "decoration". */
  imagesBare: number
}

export interface FileFacts { path: string; status: number; size: number; ok: boolean }
export interface DeadLink { to: string; status: number; from: string[] }

export interface CheckResult {
  at: string
  pages: PageFacts[]
  files: FileFacts[]
  deadLinks: DeadLink[]
  /** Crawlers robots.txt turns away from the whole site, in small letters. */
  closedBots: string[]
}

/** What assistants and search robots read besides the pages. */
export const CHECKED_FILES = ['/robots.txt', '/sitemap.xml', '/llms.txt', '/llms-full.txt', '/sitemap.md'] as const

/* ── reading a page ─────────────────────────────────────────────────────── */

/** Any address of this site as a path: the sitemap names the live site, and the panel may be open on a preview of it. */
export const pathOf = (href: string, base = 'https://site.invalid'): string => {
  try {
    const { pathname } = new URL(href, base)
    return decodeURI(pathname).replace(/(.)\/+$/, '$1')
  } catch { return href }
}

/** The addresses in sitemap.xml, each once. */
export const sitemapPaths = (xml: string): string[] =>
  [...new Set([...xml.matchAll(/<url>\s*<loc>([^<]+)<\/loc>/g)].map((m) => pathOf(m[1].replace(/&amp;/g, '&'))))]

/** Who robots.txt keeps out of everything. */
export function closedIn(robots: string): string[] {
  const out: string[] = []
  let names: string[] = [], rules = false
  for (const raw of robots.split(/\r?\n/)) {
    const [key, value = ''] = raw.replace(/#.*/, '').split(/:(.*)/).map((x) => x.trim())
    if (/^user-agent$/i.test(key)) { if (rules) { names = []; rules = false } names.push(value.toLowerCase()) }
    else if (key) { rules = true; if (/^disallow$/i.test(key) && value === '/') out.push(...names) }
  }
  return out
}

function typesIn(node: unknown, into: Set<string>): void {
  if (Array.isArray(node)) { node.forEach((n) => typesIn(n, into)); return }
  if (!node || typeof node !== 'object') return
  for (const [key, value] of Object.entries(node)) {
    if (key === '@type') (Array.isArray(value) ? value : [value]).forEach((t) => typeof t === 'string' && into.add(t))
    else typesIn(value, into)
  }
}

export function factsOf(path: string, status: number, redirected: boolean, doc: Document): { facts: PageFacts; links: string[] } {
  const meta = (selector: string) => doc.querySelector(selector)?.getAttribute('content')?.trim() ?? ''
  const schema = new Set<string>()
  let schemaBroken = 0
  doc.querySelectorAll('script[type="application/ld+json"]').forEach((s) => {
    try { typesIn(JSON.parse(s.textContent ?? ''), schema) } catch { schemaBroken++ }
  })
  const canonical = doc.querySelector('link[rel="canonical"]')?.getAttribute('href')
  const languages: PageFacts['languages'] = {}
  doc.querySelectorAll('link[rel="alternate"][hreflang]').forEach((l) => { languages[l.getAttribute('hreflang')!.toLowerCase()] = pathOf(l.getAttribute('href') ?? '') })
  const links = [...doc.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')!)
    .filter((h) => /^\/(?!\/)/.test(h) && !/^\/(api|login)(\/|$|\?)/.test(h)).map((h) => pathOf(h))
  return {
    facts: {
      path, status, redirected,
      title: doc.querySelector('title')?.textContent?.trim() ?? '',
      description: meta('meta[name="description"]'),
      h1: doc.querySelectorAll('h1').length,
      canonical: canonical ? pathOf(canonical) : null,
      languages,
      lang: doc.documentElement.getAttribute('lang') ?? '',
      noindex: /noindex/i.test(meta('meta[name="robots"]')),
      shareImage: !!meta('meta[property="og:image"]'),
      schema: [...schema],
      schemaBroken,
      imagesBare: doc.querySelectorAll('img:not([alt])').length,
    },
    links: [...new Set(links)],
  }
}

/** A page that did not answer, or answered with something that is not a page. */
export const noPage = (path: string, status: number): PageFacts => ({
  path, status, redirected: false, title: '', description: '', h1: 0, canonical: null, languages: {}, lang: '',
  noindex: false, shareImage: false, schema: [], schemaBroken: 0, imagesBare: 0,
})

/* ── the rules ──────────────────────────────────────────────────────────── */

/** bad: search loses the page or reads it wrong. soft: it works, and could be better. */
export type Grade = 'bad' | 'soft'
export type Part = 'seo' | 'aeo' | 'geo'
export interface Remark { path: string; note?: Two }
export interface Rule {
  id: string
  part: Part
  grade: Grade
  name: Two
  why: Two
  find: (r: CheckResult) => Remark[]
}

const localeOf = (path: string) => (/^\/(ru|uz)(\/|$)/.exec(path)?.[1] ?? 'en')
const opened = (r: CheckResult) => r.pages.filter((p) => p.status === 200)
const each = (r: CheckResult, wrong: (p: PageFacts) => Two | boolean): Remark[] =>
  opened(r).flatMap((p) => { const w = wrong(p); return w ? [{ path: p.path, ...(w === true ? {} : { note: w }) }] : [] })

const letters = (n: number): Two => [`${n} characters`, `${n} зн.`]

/** Pages that say the same where each should say its own. */
function same(r: CheckResult, of: (p: PageFacts) => string): Remark[] {
  const by = new Map<string, PageFacts[]>()
  for (const p of opened(r)) { const t = of(p).toLowerCase(); if (t) by.set(t, [...(by.get(t) ?? []), p]) }
  return [...by.values()].filter((l) => l.length > 1).flatMap((l) => l.map((p) => {
    const other = l.find((x) => x !== p)!.path
    return { path: p.path, note: [`the same as ${other}`, `как у ${other}`] as Two }
  }))
}

const isService = (path: string) => /^(\/(ru|uz))?\/services\/[^/]+$/.test(path)
const isHome = (path: string) => /^\/((ru|uz))?$/.test(path)

export const RULES: readonly Rule[] = [
  {
    id: 'open', part: 'seo', grade: 'bad', name: ['Every page opens', 'Все страницы открываются'],
    why: ['An address in the sitemap that leads nowhere, or somewhere else, is dropped from search.', 'Адрес из карты сайта, который не открывается или ведёт на другую страницу, выпадает из поиска.'],
    find: (r) => !r.pages.length ? [{ path: '/sitemap.xml', note: ['names no pages', 'не называет ни одной страницы'] }] : r.pages.filter((p) => p.status !== 200 || p.redirected).map((p) => ({ path: p.path, note: p.status === 200 ? ['leads to another page', 'ведёт на другую страницу'] : p.status ? [`answer ${p.status}`, `ответ ${p.status}`] : ['no answer', 'нет ответа'] })),
  },
  {
    id: 'index', part: 'seo', grade: 'bad', name: ['None is closed to search', 'Ни одна не закрыта от поиска'],
    why: ['The page is in the sitemap and says “noindex” at the same time.', 'Страница есть в карте сайта и при этом просит не показывать её (noindex).'],
    find: (r) => each(r, (p) => p.noindex),
  },
  {
    id: 'canonical', part: 'seo', grade: 'bad', name: ['The main address is its own', 'Основной адрес указан верно'],
    why: ['The canonical names the address search shows. Naming another page removes this one.', 'Canonical говорит, какой адрес показывать. Если там другая страница, эта из поиска уйдёт.'],
    find: (r) => each(r, (p) => (p.canonical === null ? ['not named', 'не указан'] : p.canonical !== p.path ? [`names ${p.canonical}`, `указан ${p.canonical}`] : false)),
  },
  {
    id: 'languages', part: 'seo', grade: 'bad', name: ['Languages point at each other', 'Языки ссылаются друг на друга'],
    why: ['By hreflang Google and Yandex show a Russian page to Russian speakers and an Uzbek one to Uzbek speakers.', 'По hreflang Google и Яндекс показывают русскую страницу тем, кто ищет по-русски, а узбекскую тем, кто ищет по-узбекски.'],
    find: (r) => {
      const at = new Map(r.pages.map((p) => [p.path, p]))
      return each(r, (p) => {
        const l = localeOf(p.path)
        if (p.lang.slice(0, 2) !== l) return [`the page says it is “${p.lang}”`, `на странице указан язык «${p.lang}»`]
        if (p.languages[l] !== p.path) return ['does not name itself', 'не называет саму себя']
        const lost = Object.entries(p.languages).find(([code, to]) => code !== 'x-default' && at.get(to)?.languages[l] !== p.path)
        return lost ? [`${lost[1]} does not point back`, `${lost[1]} не ссылается обратно`] : false
      })
    },
  },
  {
    id: 'title', part: 'seo', grade: 'bad', name: ['Every page has a title', 'У всех страниц есть заголовок'],
    why: ['The title is the blue line in search results.', 'Заголовок (title) — это синяя строка в выдаче.'],
    find: (r) => each(r, (p) => !p.title),
  },
  {
    id: 'title-same', part: 'seo', grade: 'soft', name: ['Titles do not repeat', 'Заголовки не повторяются'],
    why: ['Two pages with one title compete for the same search.', 'Две страницы с одним заголовком спорят за один и тот же запрос.'],
    find: (r) => same(r, (p) => p.title),
  },
  {
    id: 'title-long', part: 'seo', grade: 'soft', name: ['Titles fit in the results', 'Заголовки помещаются в выдаче'],
    why: [`Google shows about ${TITLE_GOOD[1]} characters and cuts the rest. Very short ones waste the place.`, `Google показывает около ${TITLE_GOOD[1]} знаков, остальное обрезает. Слишком короткий заголовок теряет место.`],
    // A few characters over are still shown: letters differ in width.
    find: (r) => each(r, (p) => p.title !== '' && (p.title.length > TITLE_GOOD[1] + 8 || p.title.length < 15) && letters(p.title.length)),
  },
  {
    id: 'description', part: 'seo', grade: 'bad', name: ['Every page has a description', 'У всех страниц есть описание'],
    why: ['Without one the search engine picks any piece of the page to show under the title.', 'Без описания поисковик сам выберет, какой кусок страницы показать под заголовком.'],
    find: (r) => each(r, (p) => !p.description),
  },
  {
    id: 'description-same', part: 'seo', grade: 'soft', name: ['Descriptions do not repeat', 'Описания не повторяются'],
    why: ['The same text under different pages says nothing about either.', 'Один и тот же текст под разными страницами не объясняет, чем они отличаются.'],
    find: (r) => same(r, (p) => p.description),
  },
  {
    id: 'description-long', part: 'seo', grade: 'soft', name: ['Descriptions fit in the results', 'Описания помещаются в выдаче'],
    why: [`About ${DESCRIPTION_GOOD[1]} characters are shown. Under 60 there is usually nothing to choose by.`, `Видно около ${DESCRIPTION_GOOD[1]} знаков. Короче 60 обычно не по чему выбрать.`],
    find: (r) => each(r, (p) => p.description !== '' && (p.description.length > DESCRIPTION_GOOD[1] + 20 || p.description.length < 60) && letters(p.description.length)),
  },
  {
    id: 'h1', part: 'seo', grade: 'bad', name: ['One main heading on a page', 'Один главный заголовок на странице'],
    why: ['H1 says what the page is about. Without it, or with several, that is less clear.', 'H1 говорит, о чём страница. Без него или с несколькими сразу это менее понятно.'],
    find: (r) => each(r, (p) => (p.h1 === 1 ? false : p.h1 ? [`${p.h1} headings`, `заголовков: ${p.h1}`] : ['none', 'нет'])),
  },
  {
    id: 'links', part: 'seo', grade: 'bad', name: ['Links lead somewhere', 'Ссылки ведут на существующие страницы'],
    why: ['A link on the site that opens an error loses both the visitor and the robot.', 'Ссылка на сайте, которая открывает ошибку, теряет и посетителя, и робота.'],
    find: (r) => r.deadLinks.map((l) => ({ path: l.to, note: [`${l.status || 'no answer'}, linked from ${l.from[0]}${l.from.length > 1 ? ` and ${l.from.length - 1} more` : ''}`, `${l.status || 'нет ответа'}, ссылка на ${l.from[0]}${l.from.length > 1 ? ` и ещё ${l.from.length - 1}` : ''}`] })),
  },
  {
    id: 'images', part: 'seo', grade: 'soft', name: ['Pictures are described', 'Картинки подписаны'],
    why: ['By the description (alt) a picture is found in image search, and read aloud to those who do not see it.', 'По подписи (alt) картинку находят в поиске по картинкам, её же слышат незрячие посетители.'],
    find: (r) => each(r, (p) => p.imagesBare > 0 && [`without one: ${p.imagesBare}`, `без подписи: ${p.imagesBare}`]),
  },
  {
    id: 'share', part: 'seo', grade: 'soft', name: ['A link sent in a chat has a picture', 'У ссылки в мессенджере есть картинка'],
    why: ['Telegram, WhatsApp and Facebook take it from og:image.', 'Telegram, WhatsApp и Facebook берут её из og:image.'],
    find: (r) => each(r, (p) => !p.shareImage),
  },

  {
    id: 'schema', part: 'aeo', grade: 'bad', name: ['Data for robots can be read', 'Данные для роботов читаются'],
    why: ['Schema.org data tells a robot what is on the page: a service, a case, questions and answers.', 'Разметка Schema.org объясняет роботу, что на странице: услуга, кейс, вопросы и ответы.'],
    find: (r) => each(r, (p) => (p.schemaBroken ? [`broken: ${p.schemaBroken}`, `с ошибкой: ${p.schemaBroken}`] : p.schema.length ? false : ['none', 'нет'])),
  },
  {
    id: 'faq', part: 'aeo', grade: 'soft', name: ['Services answer questions', 'На страницах услуг есть ответы'],
    why: ['A question with a ready answer is what Google’s and Alice’s short answers and assistants quote.', 'Вопрос с готовым ответом берут в быстрые ответы Google и Алисы, его же цитируют ИИ-помощники.'],
    find: (r) => each(r, (p) => isService(p.path) && !p.schema.includes('FAQPage')),
  },
  {
    id: 'crumbs', part: 'aeo', grade: 'soft', name: ['The place in the site is marked', 'Место страницы на сайте размечено'],
    why: ['“Services › Branding” instead of a bare address in the results.', 'В выдаче вместо голого адреса видно «Услуги › Брендинг».'],
    find: (r) => each(r, (p) => !isHome(p.path) && p.status === 200 && !p.schema.includes('BreadcrumbList')),
  },

  {
    id: 'files', part: 'geo', grade: 'bad', name: ['Files for robots and assistants open', 'Файлы для роботов и ИИ открываются'],
    why: ['robots.txt and sitemap.xml are read by search; llms.txt and sitemap.md are written for assistants.', 'robots.txt и sitemap.xml читает поиск, а llms.txt и sitemap.md написаны для ИИ-помощников.'],
    find: (r) => r.files.filter((f) => !f.ok).map((f) => ({ path: f.path, note: f.status === 200 ? ['opens, but is empty or not what it should be', 'открывается, но пустой или не тот'] : f.status ? [`answer ${f.status}`, `ответ ${f.status}`] : ['no answer', 'нет ответа'] })),
  },
  {
    id: 'studio', part: 'geo', grade: 'bad', name: ['The studio introduces itself', 'Студия представлена роботам'],
    why: ['The name, city, contacts and profiles as data on the homepage: assistants take facts about the company from there.', 'Название, город, контакты и соцсети в данных на главной: оттуда ИИ берёт факты о компании.'],
    find: (r) => each(r, (p) => isHome(p.path) && !p.schema.some((t) => /^(Organization|ProfessionalService|LocalBusiness)$/.test(t))),
  },
  {
    id: 'bots', part: 'geo', grade: 'soft', name: ['Assistants are let in', 'ИИ-помощники впущены на сайт'],
    why: ['A crawler robots.txt turns away will not name the studio in its answers.', 'Робот, которому robots.txt закрыл вход, не назовёт студию в своих ответах.'],
    find: (r) => AI_BOTS.filter((b) => b.kind !== 'training' && r.closedBots.includes(b.names[0].toLowerCase())).map((b) => ({ path: '/robots.txt', note: [`${b.id} is turned away`, `${b.id} не впускают`] })),
  },
]

export const PARTS: Record<Part, { name: Two; hint: Two }> = {
  seo: { name: ['SEO: search', 'SEO: поиск'], hint: ['What Google and Yandex read', 'Что читают Google и Яндекс'] },
  aeo: { name: ['AEO: ready answers', 'AEO: готовые ответы'], hint: ['What short answers are made of', 'Из чего собирают быстрые ответы'] },
  geo: { name: ['GEO: assistants', 'GEO: нейросети'], hint: ['What ChatGPT, Claude, Perplexity and Alice read', 'Что читают ChatGPT, Claude, Perplexity и Алиса'] },
}

export interface Verdict { rule: Rule; remarks: Remark[] }
export const judge = (r: CheckResult): Verdict[] => RULES.map((rule) => ({ rule, remarks: rule.find(r) }))

/** Pages none of the rules has anything against. */
export function cleanPages(r: CheckResult, verdicts = judge(r)): number {
  // These three are about other addresses than the pages themselves.
  const marked = new Set(verdicts.filter((v) => !['links', 'files', 'bots'].includes(v.rule.id)).flatMap((v) => v.remarks.map((m) => m.path)))
  return r.pages.filter((p) => !marked.has(p.path)).length
}
