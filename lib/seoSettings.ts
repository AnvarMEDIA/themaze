import { isBotId } from './aiBots'
import { SITE_LOCALES, siteLocale, type SiteLocale } from './locale'

/**
 * What the panel's SEO section keeps, and the rules about it. Each part is
 * something put over the site's own: an empty one changes nothing, so the
 * texts in the message files stay what the site says until somebody writes
 * others in the panel, and come back when those are removed.
 *
 * Client-safe: the store itself is lib/seoStore.ts.
 */
export interface PageText { title?: string; description?: string }
export interface Question { q: string; a: string }
export interface SiteCode {
  /** Off: what is written stays, the site does not carry it. */
  on: boolean
  head: string
  /** Right after <body> opens, and right before it closes. */
  bodyStart: string
  bodyEnd: string
}

export interface SeoSettings {
  /** By the page's path without a language, '' for the front page. */
  pages: Record<string, Partial<Record<SiteLocale, PageText>>>
  /** Questions and answers in place of the page's own; an empty list hides the block. */
  faq: Record<string, Partial<Record<SiteLocale, Question[]>>>
  /** AI crawlers robots.txt turns away (lib/aiBots). */
  closedBots: string[]
  /** A section of its own in llms.txt and llms-full.txt, in Markdown. */
  llms: string
  code: SiteCode
}

/** What the site says by itself: the panel shows it until something else is written. */
export interface SeoOwn {
  texts: Record<string, Record<SiteLocale, { title: string; description: string }>>
  faq: Record<string, Record<SiteLocale, Question[]>>
}

export const NO_CODE: SiteCode = { on: false, head: '', bodyStart: '', bodyEnd: '' }
export const NO_SEO: SeoSettings = { pages: {}, faq: {}, closedBots: [], llms: '', code: NO_CODE }

/* ── limits ─────────────────────────────────────────────────────────────── */

/** What search engines show whole, roughly: a guide, not a wall. */
export const TITLE_GOOD = [25, 60] as const
export const DESCRIPTION_GOOD = [90, 160] as const
export const TITLE_MAX = 200
export const DESCRIPTION_MAX = 500
export const QUESTIONS_MAX = 30
export const QUESTION_MAX = 300
export const ANSWER_MAX = 3000
export const LLMS_MAX = 8000
export const CODE_MAX = 50_000

/** An answer an assistant can quote whole: two to five sentences. */
export const ANSWER_GOOD = [120, 600] as const

/* ── the pages ──────────────────────────────────────────────────────────── */

/** Pages that have no questions of their own and show a block once some are written. */
export const EXTRA_FAQ_PAGES = ['', 'about', 'portfolio', 'contact', 'internship'] as const

/* ── reading what is stored ─────────────────────────────────────────────── */

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const record = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {})

/** Whatever is in the store, in the shape above: a hand-edited or older file reads too. */
export function completeSeo(raw: unknown): SeoSettings {
  const r = record(raw), code = record(r.code)
  const pages: SeoSettings['pages'] = {}
  for (const [path, byLocale] of Object.entries(record(r.pages))) {
    for (const l of SITE_LOCALES) {
      const own = record(record(byLocale)[l])
      const title = text(own.title, TITLE_MAX), description = text(own.description, DESCRIPTION_MAX)
      if (title || description) (pages[path] ??= {})[l] = { ...(title ? { title } : {}), ...(description ? { description } : {}) }
    }
  }
  const faq: SeoSettings['faq'] = {}
  for (const [path, byLocale] of Object.entries(record(r.faq))) {
    for (const l of SITE_LOCALES) {
      const list = record(byLocale)[l]
      if (!Array.isArray(list)) continue
      ;(faq[path] ??= {})[l] = list.slice(0, QUESTIONS_MAX)
        .map((x) => ({ q: text(record(x).q, QUESTION_MAX), a: text(record(x).a, ANSWER_MAX) }))
        .filter((x) => x.q && x.a)
    }
  }
  const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')
  return {
    pages, faq,
    closedBots: Array.isArray(r.closedBots) ? [...new Set(r.closedBots.filter(isBotId))] : [],
    llms: text(r.llms, LLMS_MAX),
    code: { on: code.on === true, head: str(code.head, CODE_MAX), bodyStart: str(code.bodyStart, CODE_MAX), bodyEnd: str(code.bodyEnd, CODE_MAX) },
  }
}

const clean = (path: string) => path.replace(/^\/+|\/+$/g, '')

/** What the panel says about this page in this language, if anything. */
export const pageTextFor = (seo: SeoSettings, path: string, locale: string): PageText => seo.pages[clean(path)]?.[siteLocale(locale)] ?? {}

/** The questions written in the panel; undefined leaves the page its own. */
export const questionsFor = (seo: SeoSettings, path: string, locale: string): Question[] | undefined => seo.faq[clean(path)]?.[siteLocale(locale)]
