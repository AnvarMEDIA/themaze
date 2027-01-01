import type { Metadata } from 'next'
import { COMPANY } from './company'

export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.maze.uz'

export const BRAND = COMPANY.name

import { SITE_LOCALES, OG_LOCALE, siteLocale, type SiteLocale } from './locale'

const LOCALES = SITE_LOCALES

/**
 * Prefix a path with the locale segment. English has no prefix.
 */
export function localeHref(locale: string, path = ''): string {
  const clean = path.replace(/^\/+/, '')
  const prefix = locale === 'en' ? '' : `/${locale}`
  return `${SITE_URL}${prefix}${clean ? `/${clean}` : ''}`
}

/** The version for a reader of any other language: English, or the first there is. */
export function defaultLocale(available: readonly SiteLocale[]): SiteLocale {
  return available.includes('en') ? 'en' : available[0] ?? 'en'
}

/**
 * Build `alternates` for a public page so every locale lists every
 * other locale and x-default. Google expects all hreflang entries to
 * be reciprocal.
 *
 * @example
 *   const alternates = localizedAlternates('en', 'portfolio/uzpay-fintech')
 *
 * `available` is for a page that is not in every language (an article):
 * naming an address that answers 404 would discredit the rest.
 */
export function localizedAlternates(
  locale: string,
  path = '',
  { available = LOCALES, feed = false }: { available?: readonly SiteLocale[]; feed?: boolean } = {},
): NonNullable<Metadata['alternates']> {
  const clean = path.replace(/^\/+/, '')
  const languages: Record<string, string> = {
    'x-default': localeHref(defaultLocale(available), clean),
  }
  // Language codes alone, as the XML sitemap has them: the pages are for
  // English and Russian readers wherever they are, Uzbekistan first, and
  // "ru-RU" told search engines the Russian pages were for Russia. Two
  // different sets of codes for the same pages were also two conflicting
  // signals.
  for (const l of available) {
    languages[l] = localeHref(l, clean)
  }
  return {
    canonical: localeHref(locale, clean),
    languages,
    // The machine-readable versions of the site.
    //
    // These belong on every page, and they cannot be inherited: Next merges
    // metadata per top-level FIELD, so a page that sets `alternates` for its
    // own canonical and hreflang replaces the root layout's `alternates`
    // wholesale — types included. The RSS link declared in app/layout.tsx has
    // therefore never appeared on a single public page, because every public
    // page sets its own. Declaring them here puts them where the merge cannot
    // drop them.
    types: {
      // The feed exists only while there are articles, so their pages name it.
      ...(feed ? { 'application/rss+xml': `${SITE_URL}/feed.xml` } : {}),
      'text/plain': `${SITE_URL}/llms.txt`,
    },
  }
}

/**
 * Metadata to return from a dynamic route's `generateMetadata` when the
 * slug doesn't resolve (the page then calls `notFound()`). Explicitly
 * noindex so a placeholder/404 URL is never indexed or clustered as a
 * duplicate. Returning `{}` here would instead inherit whatever the parent
 * layout declares — which is exactly the canonical-leak we want to avoid.
 */
export const notFoundMetadata: Metadata = {
  robots: { index: false, follow: false },
}

/**
 * Per-locale Open Graph locale fields. Next.js shallow-merges metadata,
 * so a page that declares its own `openGraph` loses the root's
 * `og:locale` (hardcoded `en_US`). Spread this into each page's
 * `openGraph` so Russian pages announce `ru_RU` to social crawlers.
 *
 * @example openGraph: { title, description, ...ogLocale(locale) }
 */
export function ogLocale(locale: string, available: readonly SiteLocale[] = LOCALES): {
  locale: string
  alternateLocale: string[]
} {
  const own = siteLocale(locale)
  return { locale: OG_LOCALE[own], alternateLocale: available.filter((l) => l !== own).map((l) => OG_LOCALE[l]) }
}

/* ── titles ─────────────────────────────────────────────────────────────── */

/**
 * Resolve a page title against the root template (`%s | MAZE Studio`).
 *
 * The brand is appended only when the title doesn't already name the
 * studio; a title that does opts out via `absolute`. That single rule is
 * what makes "Insights — MAZE Studio | MAZE Studio" structurally
 * impossible, rather than something every page has to remember not to do.
 *
 * `full` is the resulting <title> — what Open Graph and Twitter should
 * carry, since neither has a template of its own.
 */
export function resolveTitle(title: string): { meta: Metadata['title']; full: string } {
  return /\bMAZE\b/i.test(title)
    ? { meta: { absolute: title }, full: title }
    : { meta: title, full: `${title} | ${BRAND}` }
}

/**
 * Trim a description to `max` characters on a word boundary. Only for
 * text assembled from stored content (a project's own copy) — authored
 * meta strings are written to length rather than cut.
 */
export function clampDescription(text: string, max = 160): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (clean.length <= max) return clean
  const cut = clean.slice(0, max - 1)
  const stop = Math.max(cut.lastIndexOf(' '), cut.lastIndexOf('—'))
  return `${(stop > max * 0.6 ? cut.slice(0, stop) : cut).replace(/[\s,;:—-]+$/, '')}…`
}

/**
 * As many whole sentences as fit. When they come out too short, up to the last
 * comma or dash that does, closed with a full stop; "…" only where there is
 * neither.
 */
export function fitDescription(text: string, most = 160, least = 90): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (clean.length <= most) return clean
  const last = (at: RegExp, room: number) => Math.max(0, ...[...clean.slice(0, room + 1).matchAll(at)].map((m) => m.index! + 1))
  const sentence = last(/[.!?](?=\s)/g, most), clause = last(/\p{L}(?=[,;:]\s|\s[—–]\s)/gu, most - 1)
  if (sentence >= least) return clean.slice(0, sentence)
  if (clause >= least) return `${clean.slice(0, clause)}.`
  return sentence >= 50 ? clean.slice(0, sentence) : clampDescription(clean, most)
}

/* ── the page metadata builder ──────────────────────────────────────────── */

export interface PageMetaInput {
  locale: string
  /** Path without the locale prefix, e.g. `portfolio/uzpay-fintech`. */
  path?: string
  title: string
  description: string
  keywords?: string[]
  /**
   * Explicit social image, a URL or one with its size, type and alt. Omit
   * to inherit the route's generated `opengraph-image.tsx`, which Next also
   * mirrors into `twitter:image`.
   */
  images?: Array<string | { url: string; width?: number; height?: number; type?: string; alt?: string }>
  type?: 'website' | 'article'
  article?: {
    publishedTime?: string
    modifiedTime?: string
    authors?: string[]
    tags?: string[]
  }
  robots?: Metadata['robots']
  /** The languages the page exists in, when not all of them. */
  available?: readonly SiteLocale[]
  /** Name the articles' RSS feed in the page's head. */
  feed?: boolean
}

/**
 * The one place a public page's metadata is assembled.
 *
 * Next.js merges metadata per top-level field, so a page that declares
 * its own `openGraph` REPLACES the root's entirely — it does not merge
 * into it. Every page that set `openGraph: { title, description }` was
 * therefore silently dropping `og:url`, `og:site_name` and `og:type`,
 * while every page that set none at all inherited the root's
 * `og:url` — announcing the homepage as the canonical target of a share
 * from any of 17 URLs. Building the whole object here makes both
 * failure modes unreachable.
 */
export function pageMeta(input: PageMetaInput): Metadata {
  const { locale, path = '', description, keywords, images, robots, available, feed } = input
  const title = resolveTitle(input.title)
  const url = localeHref(locale, path)

  const shared = {
    url,
    siteName: BRAND,
    title: title.full,
    description,
    ...ogLocale(locale, available),
    ...(images?.length ? { images } : {}),
  }

  return {
    title: title.meta,
    description,
    ...(keywords?.length ? { keywords } : {}),
    alternates: localizedAlternates(locale, path, { available, feed }),
    openGraph:
      input.type === 'article'
        ? { type: 'article', ...shared, ...(input.article ?? {}) }
        : { type: 'website', ...shared },
    twitter: {
      card: 'summary_large_image',
      title: title.full,
      description,
      ...(images?.length ? { images } : {}),
    },
    ...(robots ? { robots } : {}),
  }
}
