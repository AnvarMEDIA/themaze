import type { Two } from './admin/lang'
import { AI_BOTS } from './aiBots'
import { withoutStudioName } from './company'
import { SITE_LOCALES, type SiteLocale } from './locale'
import { fitDescription, resolveTitle } from './seo'
import type { CheckResult, PageFacts } from './seoCheck'
import { isSeoPage, SEO_PAGES } from './seoPages'
import { DESCRIPTION_GOOD, DESCRIPTION_MAX, EXTRA_FAQ_PAGES, TITLE_GOOD, TITLE_MAX, type Question, type SeoOwn, type SeoSettings } from './seoSettings'
import type { Project } from './types'
import type { SeoChange } from './validation'

/**
 * What the button "Improve SEO" on /login/seo decides by itself: from the
 * check of the site (lib/seoCheck) it makes a list of places worth another
 * text, from the answers of lib/seoWriter a list of proposals, and from those
 * that were ticked the change for the store, with a way back.
 *
 * Nothing here writes to the site. Pure functions, used by the browser and by
 * the tests.
 *
 * The order "find, propose, show the two side by side, apply what was chosen,
 * be able to undo" is that of All-In-One Free SEO Tool (MIT); going from the
 * front page down to the cases is the priority list of seo-skills (MIT).
 */

export type Field = 'title' | 'description'
/** What is wrong with a text. `same`: another page of this language says the same. */
export type Why = 'none' | 'cut' | 'long' | 'short' | 'same'

/** The page a text belongs to. A project keeps its texts in its own form. */
export interface Target { path: string; project?: string; name?: string }
export interface Spot { lang: SiteLocale; field: Field; why: Why; now: string }

export interface TextJob { kind: 'text'; target: Target; spots: Spot[] }
export interface FaqJob { kind: 'faq'; target: Target; langs: SiteLocale[]; /** What the other languages already have: to be said in the missing ones. */ given: Partial<Record<SiteLocale, Question[]>> }
export type Job = TextJob | FaqJob

export const WHY: Record<Why, Two> = {
  none: ['nothing written', 'текста нет'],
  cut: ['breaks off', 'обрывается'],
  long: ['does not fit', 'не помещается'],
  short: ['says too little', 'слишком коротко'],
  same: ['repeats another page', 'как у другой страницы'],
}

/* ── finding ────────────────────────────────────────────────────────────── */

/** "/ru/services/logo" → Russian, "services/logo". */
export function splitPath(path: string): { lang: SiteLocale; own: string } {
  const [, l, own = ''] = /^\/(?:(ru|uz)(?:\/|$))?(.*)$/.exec(path) ?? []
  return { lang: (l as SiteLocale | undefined) ?? 'en', own }
}

const sized = (n: number, [least, most]: readonly [number, number]): Why | null => (n > most ? 'long' : n < least ? 'short' : null)
/** Finer than the check, which forgives a few characters: here somebody is about to write anyway. */
export const titleWhy = (t: string): Why | null => (t ? sized(t.length, TITLE_GOOD) : 'none')
export const descriptionWhy = (d: string): Why | null => (!d ? 'none' : /(…|\.\.\.)$/.test(d) ? 'cut' : sized(d.length, DESCRIPTION_GOOD))

const ORDER = new Map(SEO_PAGES.map((p, i) => [p.path, i]))
const place = (path: string) => ORDER.get(path) ?? ORDER.size

/**
 * The places worth another text, the front page first and cases last.
 * Legal pages are left alone: nobody chooses them in search.
 */
export function plan(check: CheckResult, seo: SeoSettings, own: SeoOwn, projects: readonly Pick<Project, 'id' | 'slug' | 'title'>[]): Job[] {
  const bySlug = new Map(projects.map((p) => [p.slug, p]))
  const target = (path: string): Target | null => {
    if (isSeoPage(path)) return path.startsWith('legal/') ? null : { path }
    const slug = /^portfolio\/([^/]+)$/.exec(path)?.[1]
    const p = slug && bySlug.get(slug)
    return p ? { path, project: p.id, name: p.title } : null
  }

  const pages = check.pages.filter((p) => p.status === 200 && !p.redirected).map((facts) => ({ facts, ...splitPath(facts.path) }))
  const texts = new Map<string, TextJob>()
  const seen = new Set<string>()
  // In this order the front page keeps a text that two pages share, and the other gets one of its own.
  for (const { facts, lang, own: path } of [...pages].sort((a, b) => place(a.own) - place(b.own))) {
    const at = target(path)
    for (const field of ['title', 'description'] as const) {
      const now = facts[field], key = `${lang}|${field}|${now.toLowerCase()}`
      const why = (field === 'title' ? titleWhy : descriptionWhy)(now) ?? (seen.has(key) ? 'same' : null)
      if (now) seen.add(key)
      if (!why || !at) continue
      const job = texts.get(path) ?? { kind: 'text' as const, target: at, spots: [] }
      job.spots.push({ lang, field, why, now })
      texts.set(path, job)
    }
  }

  const faq: FaqJob[] = []
  const answers = [...EXTRA_FAQ_PAGES, ...SEO_PAGES.filter((p) => p.group === 'services').map((p) => p.path)]
  for (const path of answers) {
    const written = (l: SiteLocale) => seo.faq[path]?.[l] ?? own.faq[path]?.[l]
    const open = pages.filter((p) => p.own === path)
    // An empty list was left on purpose: the block is hidden there.
    const langs = SITE_LOCALES.filter((l) => open.some((p) => p.lang === l && !p.facts.schema.includes('FAQPage')) && !written(l))
    if (!langs.length) continue
    const given = Object.fromEntries(SITE_LOCALES.flatMap((l) => { const list = written(l); return list?.length ? [[l, list]] : [] }))
    faq.push({ kind: 'faq', target: { path }, langs, given })
  }

  return [...texts.values(), ...faq].sort((a, b) => place(a.target.path) - place(b.target.path) || (a.kind === b.kind ? 0 : a.kind === 'text' ? -1 : 1))
}

/** Titles of the other pages in these languages: a new one must not repeat them. */
export function takenTitles(check: CheckResult, path: string, langs: readonly SiteLocale[], most = 60): string[] {
  const near = (p: PageFacts) => splitPath(p.path).own.split('/')[0] === path.split('/')[0]
  return check.pages.filter((p) => { const at = splitPath(p.path); return p.title && at.own !== path && langs.includes(at.lang) })
    .sort((a, b) => Number(near(b)) - Number(near(a))).slice(0, most).map((p) => withoutStudioName(p.title))
}

/** Crawlers of assistants that answer people and are not let in. */
export const shutOut = (closed: readonly string[]): string[] => AI_BOTS.filter((b) => b.kind !== 'training' && closed.includes(b.id)).map((b) => b.id)

/* ── the written text, made fit ─────────────────────────────────────────── */

/** A title without "MAZE" gets " | MAZE Studio" added, 14 characters, and Google shows about 60. */
export const TITLE_ROOM = 46

// A title the model let run over loses its last clause (from " — ", a comma,
// "for", "in", "для", "в"…) rather than stopping mid-phrase; only when no
// clause fits is it cut at a word, and then a dangling "for"/"и" or a Russian
// adjective left without its noun ("…стиль частной") goes too. Nothing is
// invented to fill it.
const CLAUSE_BREAKS = [' — ', ', ', ': ', ' for ', ' in ', ' from ', ' для ', ' в ', ' из ']
const TRAILING_FILLER =
  /(?:\s+(?:for|and|of|in|with|a|an|the|для|и|в|с|из|на|va|uchun|bilan|[а-яё]+(?:ой|ый|ий|ая|яя|ое|ее|ые|ие|ых|их|ого|его|ому|ему|ую|юю)))+$/i

export function fitTitle(title: string, most = TITLE_ROOM): string {
  const clean = title.replace(/\s+/g, ' ').trim()
  if (clean.length <= most) return clean
  let at = -1
  for (const b of CLAUSE_BREAKS) {
    for (let i = clean.indexOf(b); i !== -1 && i <= most; i = clean.indexOf(b, i + 1)) at = Math.max(at, i)
  }
  const cut = at >= most * 0.4
    ? clean.slice(0, at)
    : clean.slice(0, clean.lastIndexOf(' ', most) > 0 ? clean.lastIndexOf(' ', most) : most)
  return cut.replace(TRAILING_FILLER, '').replace(/[\s,;:—-]+$/, '')
}

/** Uzbek is written with oʻ and gʻ (ʻ) and a tutuq belgisi (ʼ), whatever mark was typed for them. */
export const uzbek = (s: string): string =>
  s.replace(/([oOgG])['‘’`´ʼ]/g, '$1ʻ').replace(/(\p{L})['‘’`´](?=\p{L})/gu, '$1ʼ')

/** Anything written by the model for a page in `lang`, in the site's own spelling. */
export const tidy = (s: string, lang: SiteLocale): string => {
  const t = s.replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/[ \t]+/g, ' ').trim()
  return lang === 'uz' ? uzbek(t) : t
}

/** Without a writer: what can be made right by cutting alone, and null where that does not help. */
export function shorten({ field, why, now }: Spot): string | null {
  if (why !== 'long' && why !== 'cut') return null
  if (field === 'title') {
    const t = fitTitle(withoutStudioName(now))
    return t.length >= 10 && titleWhy(resolveTitle(t).full) === null ? t : null
  }
  const ended = now.replace(/\s*(…|\.\.\.)$/, '')
  const last = Math.max(...['.', '!', '?'].map((c) => ended.lastIndexOf(`${c} `))) + 1
  const d = fitDescription(why === 'cut' ? ended.slice(0, last) : now)
  return descriptionWhy(d) === null ? d : null
}

/* ── what to look at twice ──────────────────────────────────────────────── */

const numbers = (s: string) => (s.match(/\d+(?:[\s\u00A0\u202F.,]\d{3})*(?:[.,]\d+)?/g) ?? []).map((n) => n.replace(/[^\d]/g, ''))

/** Words that promise. Each is fine where the page itself says it, and a lie where it does not. */
const PROMISES: Record<SiteLocale, RegExp> = {
  en: /\b(best|leading|top|#1|number one|unique|world-class|award-winning|guarantee\w*|cheap\w*|affordable|fastest|unmatched|premier)\b/giu,
  ru: /(?<!\p{L})(лучш\p{L}*|ведущ\p{L}*|№\s?1|номер один|уникальн\p{L}*|гарант\p{L}*|недорог\p{L}*|дешев\p{L}*|дёшев\p{L}*|топов\p{L}*|идеальн\p{L}*|непревзойд\p{L}*)/giu,
  uz: /(?<!\p{L})(eng yaxshi|yetakchi\p{L}*|kafolat\p{L}*|noyob\p{L}*|arzon\p{L}*|mukammal\p{L}*|tengsiz\p{L}*)/giu,
}

/**
 * What the text says and the page does not: a number, a promise. Such a
 * proposal is shown unticked, with the reason. After the rule every one of
 * the tools repeats: nothing on a page that the owner did not say.
 */
export function doubts(text: string, source: string, lang: SiteLocale): Two | null {
  const known = new Set(numbers(source))
  const strange = [...new Set(numbers(text))].filter((n) => !known.has(n))
  if (strange.length) return [`Check it: the page has no number ${strange.join(', ')}`, `Проверьте: на странице нет числа ${strange.join(', ')}`]
  const said = source.toLowerCase()
  const promise = (text.match(PROMISES[lang]) ?? []).find((w) => !said.includes(w.toLowerCase().slice(0, 6)))
  return promise ? [`Check it: the page does not say “${promise}”`, `Проверьте: на странице нет слов «${promise}»`] : null
}

/* ── proposals ──────────────────────────────────────────────────────────── */

export interface TextProposal { kind: 'text'; id: string; on: boolean; target: Target; spot: Spot; next: string; doubt?: Two }
export interface FaqProposal { kind: 'faq'; id: string; on: boolean; target: Target; lists: Partial<Record<SiteLocale, Question[]>>; doubt?: Two }
export interface BotsProposal { kind: 'bots'; id: 'bots'; on: boolean; bots: string[] }
export type Proposal = TextProposal | FaqProposal | BotsProposal

/** What /api/seo-improve answers with. */
export type Written =
  | { kind: 'text'; texts: { lang: SiteLocale; field: Field; text: string; doubt?: Two }[] }
  | { kind: 'faq'; lists: Partial<Record<SiteLocale, Question[]>>; doubt?: Two }

/** Short texts come ticked; what has to be read through first does not. */
export function proposalsOf(job: Job, written: Written): Proposal[] {
  if (job.kind === 'faq') {
    if (written.kind !== 'faq') return []
    const lists = Object.fromEntries(job.langs.flatMap((l) => (written.lists[l]?.length ? [[l, written.lists[l]]] : [])))
    return Object.keys(lists).length ? [{ kind: 'faq', id: `faq|${job.target.path}`, on: false, target: job.target, lists, doubt: written.doubt }] : []
  }
  if (written.kind !== 'text') return []
  return job.spots.flatMap((spot) => {
    const w = written.texts.find((t) => t.lang === spot.lang && t.field === spot.field)
    const shown = w && (spot.field === 'title' ? resolveTitle(w.text).full : w.text)
    return w?.text && shown !== spot.now ? [{ kind: 'text' as const, id: `${job.target.path}|${spot.lang}|${spot.field}`, on: !w.doubt, target: job.target, spot, next: w.text, doubt: w.doubt }] : []
  })
}

/* ── applying, and the way back ─────────────────────────────────────────── */

/** One changed place: what was kept there (`null`: nothing, the site's own text) and what was put. */
export interface Applied {
  at: string
  pages: { path: string; lang: SiteLocale; field: Field; was: string; set: string }[]
  faq: { path: string; lang: SiteLocale; was: Question[] | null; set: Question[] }[]
  bots: { opened: string[] } | null
  projects: { id: string; lang: SiteLocale; field: Field; was: string; set: string }[]
}

export const count = (a: Applied) => a.pages.length + a.faq.length + a.projects.length + (a.bots ? a.bots.opened.length : 0)

type PageTexts = NonNullable<SeoChange['pages']>

/** The store takes a page's title and description together, so the one that stays is sent as it is. */
function pagesChange(edits: readonly { path: string; lang: SiteLocale; field: Field; to: string }[], seo: SeoSettings): PageTexts {
  const out: PageTexts = {}
  for (const { path, lang, field, to } of edits) {
    const now = seo.pages[path]?.[lang]
    const page = (out[path] ??= {})
    page[lang] = { title: now?.title ?? '', description: now?.description ?? '', ...page[lang], [field]: to }
  }
  return out
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/**
 * The change for /api/seo made of what was ticked, over what is stored at this
 * moment, and the note to go back by. Texts of projects are in the note only:
 * they go to the project itself (`projectPatch`).
 */
export function changeOf(chosen: readonly Proposal[], seo: SeoSettings, own: SeoOwn, projects: readonly Project[], at = new Date().toISOString()): { change: SeoChange; applied: Applied } {
  const applied: Applied = { at, pages: [], faq: [], bots: null, projects: [] }
  for (const p of chosen) {
    if (p.kind === 'bots') {
      const opened = p.bots.filter((b) => seo.closedBots.includes(b))
      if (opened.length) applied.bots = { opened }
    } else if (p.kind === 'faq') {
      for (const lang of SITE_LOCALES) {
        const set = (p.lists[lang] ?? []).map(({ q, a }) => ({ q: q.trim(), a: a.trim() })).filter((x) => x.q && x.a)
        if (set.length) applied.faq.push({ path: p.target.path, lang, was: seo.faq[p.target.path]?.[lang] ?? null, set })
      }
    } else {
      const { lang, field } = p.spot, { path, project } = p.target, next = p.next.trim()
      if (!next) continue
      if (project) {
        const now = projects.find((x) => x.id === project)
        if (now) applied.projects.push({ id: project, lang, field, was: now[projectKey(field, lang)] ?? '', set: next })
        continue
      }
      const mine = own.texts[path]?.[lang]
      // The site's own text is not stored: when it is improved later, the page follows it.
      const set = (field === 'title' ? resolveTitle(next).full === mine?.title : next === mine?.description) ? '' : next
      applied.pages.push({ path, lang, field, was: seo.pages[path]?.[lang]?.[field] ?? '', set })
    }
  }
  const change: SeoChange = {}
  if (applied.pages.length) change.pages = pagesChange(applied.pages.map((e) => ({ ...e, to: e.set })), seo)
  for (const f of applied.faq) ((change.faq ??= {})[f.path] ??= {})[f.lang] = f.set
  if (applied.bots) change.closedBots = seo.closedBots.filter((b) => !applied.bots!.opened.includes(b))
  return { change, applied }
}

/** Back to what was there, except where somebody has written something else since. */
export function undoOf(a: Applied, seo: SeoSettings): SeoChange {
  const change: SeoChange = {}
  const pages = a.pages.filter((e) => (seo.pages[e.path]?.[e.lang]?.[e.field] ?? '') === e.set)
  if (pages.length) change.pages = pagesChange(pages.map((e) => ({ ...e, to: e.was })), seo)
  for (const f of a.faq) if (same(seo.faq[f.path]?.[f.lang] ?? null, f.set)) ((change.faq ??= {})[f.path] ??= {})[f.lang] = f.was
  const shut = a.bots?.opened.filter((b) => !seo.closedBots.includes(b)) ?? []
  if (shut.length) change.closedBots = [...seo.closedBots, ...shut]
  return change
}

const CAP = { en: '', ru: 'Ru', uz: 'Uz' } as const
export const projectKey = (field: Field, lang: SiteLocale) => `${field === 'title' ? 'metaTitle' : 'metaDescription'}${CAP[lang]}` as
  'metaTitle' | 'metaTitleRu' | 'metaTitleUz' | 'metaDescription' | 'metaDescriptionRu' | 'metaDescriptionUz'

/**
 * What is sent to a project for its new search texts.
 *
 * With an Uzbek one go all the Uzbek texts the page shows now. The first save
 * of any of them says "the Uzbek of this project is written in the panel"
 * (lib/portfolio, uzEditedAt), and what was stored before would then come out:
 * machine Uzbek from May 2026 that the site has never shown.
 */
export function projectPatch(p: Project, texts: readonly { lang: SiteLocale; field: Field; to: string }[]): Partial<Project> {
  const patch: Partial<Project> = {}
  if (texts.some((t) => t.lang === 'uz')) Object.assign(patch, {
    titleUz: p.titleUz ?? '', shortDescriptionUz: p.shortDescriptionUz ?? '', descriptionUz: p.descriptionUz ?? '',
    servicesUz: p.servicesUz ?? [], resultsUz: p.resultsUz ?? '', metaTitleUz: p.metaTitleUz ?? '', metaDescriptionUz: p.metaDescriptionUz ?? '',
  })
  for (const { lang, field, to } of texts) patch[projectKey(field, lang)] = to
  return patch
}

/** As long as the fields of each kind take. */
export const roomFor = (p: TextProposal) => (p.target.project ? { title: 70, description: 200 } : { title: TITLE_MAX, description: DESCRIPTION_MAX })[p.spot.field]
