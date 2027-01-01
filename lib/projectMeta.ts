import type { Project } from './types'
import { categoryLabel } from './utils'
import { clampDescription } from './seo'
import { withoutStudioName } from './company'
import { siteLocale } from './locale'
import { projectText } from './projectText'
import { captionOf } from './imageCaptions'

/**
 * "{discipline} for {client}" in each language. Uzbek puts the client first
 * ("Chocolato uchun brending"), so the phrase is built whole, not from a
 * translated "for".
 */
function forClient(locale: string, discipline: string, client: string, withWord = false): string {
  const l = siteLocale(locale)
  if (l === 'uz') return `${client} uchun ${discipline}${withWord ? ' loyihasi' : ''}`
  if (l === 'ru') return `${discipline}${withWord ? ' проект' : ''} для ${client}`
  return `${discipline}${withWord ? ' project' : ''} for ${client}`
}

/**
 * What a project image shows, in the page's language:
 *   1. the caption written in the admin
 *   2. the one written from the picture itself (content/image-alts.json)
 *   3. for a picture nobody has described yet: "{title} — {category} project for {client}"
 *
 * The third is the same for every such picture of a case, so it is the last
 * resort: it names the case, not the picture.
 */
export function imageAlt(project: Project, url: string, locale = 'en'): string {
  const l = siteLocale(locale)
  const own = l === 'uz' ? project.imageAltsUz : l === 'ru' ? project.imageAltsRu : project.imageAlts
  const caption = own?.[url]?.trim() || captionOf(url, l)
  if (caption) return caption

  const title     = projectText(project, locale).title
  const first     = project.categories[0]
  const catLabel  = first ? categoryLabel(first, locale) : ''

  return catLabel
    ? `${title} — ${forClient(locale, catLabel, project.client, true)}`
    : `${title} — ${project.client}`
}

const key = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

/** Characters the root template will append: " | MAZE Studio". */
const BRAND_TAIL = 14
/** Google truncates a result title around here. */
const TITLE_BUDGET = 60
/** And its description around here. */
const DESCRIPTION_BUDGET = 160

/**
 * SEO meta title for a project. Override > composed default > plain title.
 *
 * The composed form wants to say three things — the work, the discipline and
 * the client — but "Samarkand Heritage — Branding for Samarkand Heritage
 * Hotel | MAZE Studio" is 72 characters, so the SERP cut it mid-client and
 * the visible half said the name twice. Rather than guess which clients are
 * redundant, drop the least important clause only when the fuller one would
 * not survive truncation anyway: "TechUZ — UI/UX for TechUZ Accelerator"
 * fits and keeps the client, the Samarkand one does not and loses it.
 */
export function projectMetaTitle(project: Project, locale = 'en'): string {
  const text     = projectText(project, locale)
  // The studio's name is added by resolveTitle, in its one spelling.
  if (text.metaTitle) return withoutStudioName(text.metaTitle)

  const title    = text.title
  const first    = project.categories[0]
  const catLabel = first ? categoryLabel(first, locale) : ''
  const client   = project.client?.trim() ?? ''
  // A client that only restates the title adds nothing at any length.
  const sameName = Boolean(client) && key(client) === key(title)

  const candidates = [
    catLabel && client && !sameName ? `${title} — ${forClient(locale, catLabel, client)}` : '',
    catLabel ? `${title} — ${catLabel}` : '',
    client && !sameName ? `${title} — ${client}` : '',
    title,
  ].filter(Boolean)

  return candidates.find((c) => c.length + BRAND_TAIL <= TITLE_BUDGET) ?? candidates[candidates.length - 1]
}

/**
 * A case study's meta description.
 *
 * Case-study copy is written English-first, so a Russian page whose
 * `shortDescriptionRu` is empty used to serve the English sentence
 * verbatim — a Russian result with an English snippet. When the Russian
 * copy is missing we compose from the fields that ARE Russian (the
 * category label, the studio frame) and let the client and project names
 * stand as the proper nouns they are, rather than shipping the wrong
 * language. Either way the sentence is closed with where the work was
 * done, which is the part search engines and answer engines quote.
 */
export function projectMetaDescription(project: Project, locale = 'en'): string {
  const l        = siteLocale(locale)
  const text     = projectText(project, l)
  // Written by somebody for this place: it is shown as written. A few
  // characters over are for the search engine to fold, not for us to cut
  // mid-phrase; the check in /login/seo says which are too long.
  if (text.metaDescription) return text.metaDescription

  // Only the language's own field counts here: projectText() falls back
  // across languages, and a snippet in the wrong language reads as a
  // mistake in the result.
  const own = (l === 'uz' ? project.shortDescriptionUz : l === 'ru' ? project.shortDescriptionRu : project.shortDescription)?.trim() ?? ''
  // Cyrillic is the test on a Russian page, Latin on an Uzbek one.
  const usable = own && (l === 'ru' ? /[а-яё]/i.test(own) : l === 'uz' ? !/[а-яё]/i.test(own) : true)

  const lead   = `${(usable ? own : projectMetaTitle(project, l)).replace(/[.\s]+$/, '')}.`
  // The closing line whole, a shorter one, or none: a sentence that stops at
  // "branding and…" says less than no sentence at all.
  const frames = l === 'uz'
    ? [' MAZE Studio keysi — Toshkentdagi brending va dizayn studiyasi.', ' MAZE Studio, Toshkent.']
    : l === 'ru'
    ? [' Кейс MAZE Studio — брендинговой и дизайн-студии из Ташкента.', ' MAZE Studio, Ташкент.']
    : [' A MAZE Studio case study — branding and design from Tashkent, Uzbekistan.', ' By MAZE Studio, Tashkent.']
  const frame  = [...frames, ''].find((f) => lead.length + f.length <= DESCRIPTION_BUDGET) ?? ''

  return clampDescription(lead + frame)
}
