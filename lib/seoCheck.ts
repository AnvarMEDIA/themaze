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
 *
 * Some of the rules were picked from open tools, each written anew here:
 * the order of headings, orphan pages and http:// links from SEOnaut, missing
 * fields of the data from CrawlSEO, cut-off descriptions from All-In-One Free
 * SEO Tool, one subject for the title and the heading from seo-skills and
 * python-seo-analyzer, answers that stand on their own from Akii.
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

  // Read since January 2027: a check kept in the browser from before has none of these.
  /** The text of the <h1>. */
  heading?: string
  /** Where a level of headings is skipped: "h2 → h4". */
  jump?: string
  /** What the data says of something and leaves out: "Article: headline". */
  gaps?: string[]
  /** Questions whose answer cannot be quoted by itself: a few words, or a page long. */
  answersOff?: string[]
  /** The page forbids quoting it. */
  mute?: boolean
  /** Links and files by http://. */
  insecure?: number
  /** How many other pages link here. */
  inbound?: number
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

/**
 * The least each kind of data needs to be of use. Only what the page says of
 * itself: a company named inside an article may be no more than a name.
 * After CrawlSEO (MIT), which does the same over Google's own lists.
 */
const NEEDS: readonly (readonly [RegExp, readonly string[]])[] = [
  [/^(Article|NewsArticle|BlogPosting)$/, ['headline']],
  [/^(Organization|LocalBusiness|ProfessionalService)$/, ['name', 'url']],
  [/^FAQPage$/, ['mainEntity']],
  [/^BreadcrumbList$/, ['itemListElement']],
  [/^(Service|CreativeWork|WebSite)$/, ['name']],
]
const filled = (v: unknown): boolean => (Array.isArray(v) ? v.some(filled) : typeof v === 'string' ? v.trim() !== '' : v !== undefined && v !== null)

function gapsIn(data: unknown): string[] {
  if (Array.isArray(data)) return data.flatMap(gapsIn)
  if (!data || typeof data !== 'object') return []
  const node = data as Record<string, unknown>
  const types = [node['@type']].flat().filter((t): t is string => typeof t === 'string')
  // {"@id": …} alone points at something described elsewhere.
  const says = Object.keys(node).some((k) => !k.startsWith('@'))
  const own = !says ? [] : types.flatMap((t) => NEEDS.filter(([of]) => of.test(t)).flatMap(([, keys]) => keys.filter((k) => !filled(node[k])).map((k) => `${t}: ${k}`)))
  return [...own, ...gapsIn(node['@graph'])]
}

/** An answer an assistant can take whole, without the page around it. */
const QUOTABLE = [50, 800] as const

function answersIn(data: unknown): { q: string; n: number }[] {
  if (Array.isArray(data)) return data.flatMap(answersIn)
  if (!data || typeof data !== 'object') return []
  const node = data as Record<string, unknown>
  if (node['@type'] === 'Question') {
    const a = (node.acceptedAnswer as { text?: unknown } | undefined)?.text
    return [{ q: String(node.name ?? ''), n: typeof a === 'string' ? a.replace(/<[^>]+>/g, ' ').trim().length : 0 }]
  }
  return Object.values(node).flatMap(answersIn)
}

/** The first place where a heading goes down by more than one level. */
function jumpIn(doc: Document): string | undefined {
  let last = 0
  for (const h of doc.querySelectorAll('h1,h2,h3,h4,h5,h6')) {
    const level = Number(h.tagName[1])
    if (last && level > last + 1) return `h${last} → h${level}`
    last = level
  }
}

export function factsOf(path: string, status: number, redirected: boolean, doc: Document): { facts: PageFacts; links: string[] } {
  const meta = (selector: string) => doc.querySelector(selector)?.getAttribute('content')?.trim() ?? ''
  const schema = new Set<string>()
  let schemaBroken = 0
  const gaps: string[] = [], answers: { q: string; n: number }[] = []
  doc.querySelectorAll('script[type="application/ld+json"]').forEach((s) => {
    try {
      const data: unknown = JSON.parse(s.textContent ?? '')
      typesIn(data, schema)
      gaps.push(...gapsIn(data))
      answers.push(...answersIn(data))
    } catch { schemaBroken++ }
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
      heading: doc.querySelector('h1')?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
      jump: jumpIn(doc),
      gaps: [...new Set(gaps)],
      answersOff: answers.filter((a) => a.n < QUOTABLE[0] || a.n > QUOTABLE[1]).map((a) => a.q),
      mute: /nosnippet|max-snippet:\s*0\b/i.test(meta('meta[name="robots"]')),
      insecure: doc.querySelectorAll('a[href^="http://"],img[src^="http://"],script[src^="http://"],link[rel="stylesheet"][href^="http://"],iframe[src^="http://"],form[action^="http://"]').length,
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

/**
 * Whether two lines have a word in common. By its first letters: Russian and
 * Uzbek words change at the end. Short words count only as names (UI, KFC).
 */
export function shareWord(a: string, b: string): boolean {
  const stems = (s: string) => new Set((s.replace(/[ʻʼ'’`]/g, '').match(/[\p{L}\p{N}]+/gu) ?? [])
    .filter((w) => w.length > 3 || (w.length > 1 && w === w.toUpperCase())).map((w) => w.toLowerCase().slice(0, 5)))
  const of = stems(b)
  return [...stems(a)].some((w) => of.has(w))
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
    id: 'description-cut', part: 'seo', grade: 'soft', name: ['Descriptions are finished', 'Описания не обрываются'],
    why: ['A text that stops in the middle of a phrase looks broken, and the end of it is where the reason to open the page usually is.', 'Текст, который обрывается на полуслове, выглядит сломанным, а в конце обычно и стоит то, ради чего открывают страницу.'],
    find: (r) => each(r, (p) => /(…|\.\.\.)$/.test(p.description) && [`ends with “${p.description.slice(-24)}”`, `кончается на «${p.description.slice(-24)}»`]),
  },
  {
    id: 'h1', part: 'seo', grade: 'bad', name: ['One main heading on a page', 'Один главный заголовок на странице'],
    why: ['H1 says what the page is about. Without it, or with several, that is less clear.', 'H1 говорит, о чём страница. Без него или с несколькими сразу это менее понятно.'],
    find: (r) => each(r, (p) => (p.h1 === 1 ? false : p.h1 ? [`${p.h1} headings`, `заголовков: ${p.h1}`] : ['none', 'нет'])),
  },
  {
    id: 'topic', part: 'seo', grade: 'soft', name: ['The title and the heading are about one thing', 'Заголовок в поиске и на странице об одном'],
    why: ['When the title promises one thing and the heading on the page says another, Google writes a title of its own, and a visitor goes back.', 'Если в поиске обещано одно, а на странице написано другое, Google подставит свой заголовок, а посетитель вернётся назад.'],
    // The front page may be called by its name alone.
    find: (r) => each(r, (p) => !!p.heading && !!p.title && !shareWord(p.title, p.heading) && [`on the page: “${p.heading}”`, `на странице: «${p.heading}»`]),
  },
  {
    id: 'outline', part: 'seo', grade: 'soft', name: ['Headings go in order', 'Подзаголовки идут по порядку'],
    why: ['By h1, h2 and h3 a robot sees what is a part of what, and a screen reader walks the page.', 'По h1, h2 и h3 робот понимает, что во что входит, а программа для незрячих ходит по странице.'],
    find: (r) => each(r, (p) => !!p.jump && [p.jump, p.jump]),
  },
  {
    id: 'links', part: 'seo', grade: 'bad', name: ['Links lead somewhere', 'Ссылки ведут на существующие страницы'],
    why: ['A link on the site that opens an error loses both the visitor and the robot.', 'Ссылка на сайте, которая открывает ошибку, теряет и посетителя, и робота.'],
    find: (r) => r.deadLinks.map((l) => ({ path: l.to, note: [`${l.status || 'no answer'}, linked from ${l.from[0]}${l.from.length > 1 ? ` and ${l.from.length - 1} more` : ''}`, `${l.status || 'нет ответа'}, ссылка на ${l.from[0]}${l.from.length > 1 ? ` и ещё ${l.from.length - 1}` : ''}`] })),
  },
  {
    id: 'orphans', part: 'seo', grade: 'soft', name: ['Every page can be reached by a link', 'На каждую страницу есть ссылка'],
    why: ['A page named only in the sitemap is opened by robots rarely and counts as unimportant.', 'Страницу, которая есть только в карте сайта, роботы открывают редко и считают неважной.'],
    find: (r) => each(r, (p) => p.inbound === 0),
  },
  {
    id: 'secure', part: 'seo', grade: 'soft', name: ['Everything goes over https', 'Всё открывается по https'],
    why: ['A link or a picture by http:// makes the browser warn about the page.', 'Из-за ссылки или картинки по http:// браузер предупреждает, что страница небезопасна.'],
    find: (r) => each(r, (p) => !!p.insecure && [`by http://: ${p.insecure}`, `по http://: ${p.insecure}`]),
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
    id: 'schema-gaps', part: 'aeo', grade: 'soft', name: ['The data leaves nothing out', 'Данные для роботов полные'],
    why: ['Without these fields the search engine does not use the data at all.', 'Без этих полей поисковик разметку не использует совсем.'],
    find: (r) => each(r, (p) => !!p.gaps?.length && [`missing: ${p.gaps.join(', ')}`, `не хватает: ${p.gaps.join(', ')}`]),
  },
  {
    id: 'faq', part: 'aeo', grade: 'soft', name: ['Services answer questions', 'На страницах услуг есть ответы'],
    why: ['A question with a ready answer is what Google’s and Alice’s short answers and assistants quote.', 'Вопрос с готовым ответом берут в быстрые ответы Google и Алисы, его же цитируют ИИ-помощники.'],
    find: (r) => each(r, (p) => isService(p.path) && !p.schema.includes('FAQPage')),
  },
  {
    id: 'answers', part: 'aeo', grade: 'soft', name: ['Answers can be quoted whole', 'Ответы можно процитировать целиком'],
    why: [`An assistant takes an answer without the page around it. One under ${QUOTABLE[0]} characters explains nothing by itself, one over ${QUOTABLE[1]} gets cut.`, `Помощник берёт ответ без остальной страницы. Короче ${QUOTABLE[0]} знаков он сам по себе ничего не объясняет, длиннее ${QUOTABLE[1]} его обрежут.`],
    find: (r) => each(r, (p) => !!p.answersOff?.length && [p.answersOff.join(' '), p.answersOff.join(' ')]),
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
    id: 'quote', part: 'geo', grade: 'bad', name: ['Quoting is allowed', 'Цитировать разрешено'],
    why: ['“nosnippet” on a page forbids search and assistants to show a word of it.', 'Метка «nosnippet» запрещает поиску и нейросетям показывать хоть слово со страницы.'],
    find: (r) => each(r, (p) => !!p.mute),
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
