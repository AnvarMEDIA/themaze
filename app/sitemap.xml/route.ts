import {
  getPublishedProjects,
  getClientSlugs,
  indexedTagsOf,
  MIN_PROJECTS_TO_INDEX,
} from '@/lib/portfolio'
import { getPublishedPosts } from '@/lib/posts'
import { INSIGHTS_ENABLED } from '@/lib/features'
import { SITE_URL, localeHref } from '@/lib/seo'
import { VALID_CATEGORIES, slugify } from '@/lib/utils'
import { getInternshipSettings } from '@/lib/internshipStore'
import { SITE_LOCALES } from '@/lib/locale'

/**
 * The sitemap, written out here rather than returned from app/sitemap.ts.
 * Next 14 serialises a sitemap entry's url, alternates, lastmod, changefreq
 * and priority, and nothing else: the `images` that file passed for project
 * covers, galleries and post covers were dropped without a word, so the
 * image entries it was written to produce never reached the XML.
 */

// The stores are read live everywhere else in the app; a project published
// from the admin is listed on the next request.
export const dynamic = 'force-dynamic'

type ChangeFrequency = 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never'

interface Entry {
  url:             string
  lastModified:    Date
  changeFrequency: ChangeFrequency
  priority:        number
  languages:       Record<string, string>
  images:          string[]
}

/**
 * When each page's own text last changed: change the date with the text.
 * The date is how Google decides whether to come back. These pages used to
 * report one fixed day in 2024, and a service the last project saved in its
 * category, so the services rewritten on 22 November said "not changed
 * since" and Google kept showing the September text of some of them.
 */
const TEXT_CHANGED = {
  home:     '2026-12-27', // the heading and the first paragraph say what the studio is
  services: '2026-12-19', // rewritten 22 November; headings read as words 19 December
  about:    '2026-12-27', // the studio is named and described as on the homepage
  contact:  '2026-12-27',
  brief:    '2026-11-11',
  privacy:  '2026-11-13',
  terms:    '2026-10-14',
  cookies:  '2026-11-11',
} as const
const changed = (page: keyof typeof TEXT_CHANGED) => new Date(`${TEXT_CHANGED[page]}T00:00:00Z`)

/** The Uzbek pages came with this release: none of them is older. */
const UZBEK_SINCE = new Date('2026-12-19T00:00:00Z')

/* ── helpers ─────────────────────────────────────────────────────────── */

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

// Uploads from before the Blob store are site-relative paths; an image
// sitemap only accepts absolute URLs.
function absoluteUrl(src: string): string {
  return /^https?:\/\//.test(src) ? src : `${SITE_URL}/${src.replace(/^\/+/, '')}`
}

function localized(
  path:            string,
  lastModified:    Date,
  changeFrequency: ChangeFrequency,
  priority:        number,
  images:          Array<string | undefined> = [],
): Entry[] {
  const languages = {
    'x-default': localeHref('en', path),
    en: localeHref('en', path),
    ru: localeHref('ru', path),
    uz: localeHref('uz', path),
  }
  // A cover is often repeated as the first gallery image.
  const imageUrls = Array.from(new Set(
    images.filter((src): src is string => Boolean(src)).map(absoluteUrl),
  ))
  return SITE_LOCALES.map((locale) => ({
    url: localeHref(locale, path),
    lastModified: locale === 'uz' && lastModified < UZBEK_SINCE ? UZBEK_SINCE : lastModified,
    changeFrequency,
    priority,
    languages,
    images: imageUrls,
  }))
}

function maxDate(values: Array<Date | string | undefined | null>): Date | undefined {
  let best = -Infinity
  for (const v of values) {
    if (!v) continue
    const ms = new Date(v).getTime()
    if (Number.isFinite(ms) && ms > best) best = ms
  }
  return best === -Infinity ? undefined : new Date(best)
}

function toXml(entries: Entry[]): string {
  const urls = entries.map((e) => [
    '<url>',
    `<loc>${escapeXml(e.url)}</loc>`,
    ...Object.entries(e.languages).map(([lang, href]) =>
      `<xhtml:link rel="alternate" hreflang="${lang}" href="${escapeXml(href)}" />`),
    // An unparseable date would throw and take the whole sitemap down with
    // it; the element is optional, so a bad one is simply left out.
    ...(Number.isFinite(e.lastModified.getTime()) ? [`<lastmod>${e.lastModified.toISOString()}</lastmod>`] : []),
    `<changefreq>${e.changeFrequency}</changefreq>`,
    `<priority>${e.priority}</priority>`,
    ...e.images.map((src) => `<image:image><image:loc>${escapeXml(src)}</image:loc></image:image>`),
    '</url>',
  ].join('\n'))

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    // A hint for readers of the site's text, not a sitemap element: the
    // same pages as Markdown. Comments cannot contain "--".
    `<!-- Every page below also has a Markdown version, mapped at ${SITE_URL}/sitemap.md; a guide for AI assistants is at ${SITE_URL}/llms.txt -->`,
    ...urls,
    '</urlset>',
    '',
  ].join('\n')
}

/* ── main ────────────────────────────────────────────────────────────── */

export async function GET() {
  const [projects, posts, clients, internship] = await Promise.all([
    getPublishedProjects(),
    INSIGHTS_ENABLED ? getPublishedPosts() : Promise.resolve([]),
    getClientSlugs(),
    getInternshipSettings(),
  ])

  const freshestProject = maxDate(projects.map((p) => p.updatedAt)) ?? changed('home')
  const freshestPost    = maxDate(posts.map((p) => p.updatedAt))    ?? changed('home')
  const siteFreshness   = maxDate([freshestProject, freshestPost, changed('home')])  ?? changed('home')

  // Per-category freshest update
  const usedCategories = new Set<string>(projects.flatMap((p) => p.categories))
  const lastByCategory = new Map<string, Date>()
  for (const p of projects) {
    const d = new Date(p.updatedAt)
    for (const c of p.categories) {
      const prev = lastByCategory.get(c)
      if (!prev || d > prev) lastByCategory.set(c, d)
    }
  }

  // Per-client freshest update
  const lastByClient = new Map<string, Date>()
  for (const p of projects) {
    const slug = slugify(p.client)
    if (!slug) continue
    const d = new Date(p.updatedAt)
    const prev = lastByClient.get(slug)
    if (!prev || d > prev) lastByClient.set(slug, d)
  }

  // Per-tag freshest update
  const lastByTag = new Map<string, Date>()
  for (const p of projects) {
    const d = new Date(p.updatedAt)
    for (const tag of p.tags ?? []) {
      const slug = slugify(tag)
      if (!slug) continue
      const prev = lastByTag.get(slug)
      if (!prev || d > prev) lastByTag.set(slug, d)
    }
  }

  const staticPages: Entry[] = [
    ...localized('',              siteFreshness,   'weekly',  1.0),
    ...localized('portfolio',     freshestProject, 'weekly',  0.9),
    ...localized('services',      changed('services'), 'monthly', 0.8),
    // The journal is submitted only once it has something in it. An empty
    // listing offered at priority 0.8 asks a crawler to spend its budget on a
    // heading and a "nothing yet" line; the page itself carries a matching
    // noindex while it is empty, and both lift the moment a post publishes.
    ...(posts.length ? localized('insights', freshestPost, 'weekly', 0.8) : []),
    ...localized('about',         changed('about'),    'monthly', 0.7),
    ...localized('contact',       changed('contact'),  'yearly',  0.5),
    // Indexable, and the page every "Fill in the brief" button leads to, but
    // it had been left out.
    ...localized('brief',         changed('brief'),    'yearly',  0.5),
    // Listed while applications are open, dated from the day this intake
    // opened; closed, the page is noindex and leaves the sitemap with it.
    ...(internship.open
      ? localized('internship', new Date(`${internship.openedAt}T00:00:00Z`), 'weekly', 0.6)
      : []),
    ...localized('legal/privacy', changed('privacy'),  'yearly',  0.3),
    ...localized('legal/terms',   changed('terms'),    'yearly',  0.3),
    ...localized('legal/cookies', changed('cookies'),  'yearly',  0.3),
  ]

  // Service cluster landing pages — 9 indexable URLs targeting each
  // service vertical's commercial keyword. Dated by its text or by the
  // last project saved in its category ("Selected work"), the later one.
  const servicePages: Entry[] = VALID_CATEGORIES.flatMap((slug) => localized(
    `services/${slug}`,
    maxDate([lastByCategory.get(slug), changed('services')]) ?? changed('services'),
    'monthly',
    0.8,
  ))

  // Category landing pages — only emit ones that actually have at
  // least one project so we never ship 404s to crawlers.
  const categoryPages: Entry[] = VALID_CATEGORIES
    .filter((c) => usedCategories.has(c))
    .flatMap((c) => localized(
      `portfolio/category/${c}`,
      lastByCategory.get(c) ?? freshestProject,
      'weekly',
      0.8,
    ))

  // Clients with at least two projects: a one-project client page repeats
  // the project's own page and is noindex (lib/portfolio).
  const clientPages: Entry[] = clients.filter(({ count }) => count >= MIN_PROJECTS_TO_INDEX).flatMap(({ slug }) => localized(
    `portfolio/client/${slug}`,
    lastByClient.get(slug) ?? freshestProject,
    'monthly',
    0.5,
  ))

  // The few tag pages meant for search (lib/portfolio, INDEXED_TAGS).
  const tagPages: Entry[] = indexedTagsOf(projects).flatMap(({ slug }) => localized(
    `portfolio/tag/${slug}`,
    lastByTag.get(slug) ?? freshestProject,
    'monthly',
    0.4,
  ))

  // Project pages — include cover + gallery as image-sitemap entries
  // so Google Image Search has a direct signal.
  // Featured projects float to the top of the homepage and get a
  // slightly higher priority.
  const projectPages: Entry[] = projects.flatMap((p) => localized(
    `portfolio/${p.slug}`,
    new Date(p.updatedAt),
    'monthly',
    p.featured ? 0.8 : 0.7,
    [p.coverImage, ...(p.images ?? [])],
  ))

  const postPages: Entry[] = posts.flatMap((p) => localized(
    `insights/${p.slug}`,
    new Date(p.updatedAt),
    'monthly',
    0.6,
    [p.coverImage],
  ))

  const xml = toXml([
    ...staticPages,
    ...servicePages,
    ...categoryPages,
    ...clientPages,
    ...tagPages,
    ...projectPages,
    ...postPages,
  ])

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  })
}
