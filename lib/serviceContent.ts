import en from '@/messages/en.json'
import ru from '@/messages/ru.json'
import uz from '@/messages/uz.json'
import { siteLocale } from './locale'
import type { ServiceSlug } from './services'

/**
 * What a service's page says, for everything that says it: the page, its
 * structured data, its Markdown twin and llms-full.txt. The words are in the
 * message files, `servicesPage.cluster.<slug>`.
 *
 * Server only: it carries the message files of all three languages.
 */
export interface ServiceFaq { q: string; a: string }

export interface ServiceCompare {
  heading:  string
  lead:     string
  logo:     string
  identity: string
  rows:     Array<{ label: string; logo: string; identity: string }>
  link:     string
}

export interface ServiceContent {
  metaTitle:       string
  metaDescription: string
  /** The service's name, for lists, crumbs and the form. */
  title:           string
  /** The page's heading: the name, unless the page has a fuller one. */
  h1:              string
  tagline:         string
  intro:           string
  approach:        Array<{ title: string; body: string }>
  deliverables:    string[]
  /** Null on a page that shows a price and a term only when there are some. */
  timeline:        string | null
  pricing:         string | null
  faq:             ServiceFaq[]
}

type RawService = Omit<ServiceContent, 'h1' | 'faq' | 'timeline' | 'pricing'> & {
  h1?: string
  timeline: string
  pricing: string
  faq: Array<ServiceFaq & { about?: string }>
}

/** The logo page's own blocks: the six logos and logo against identity. */
export interface LogoBlocks {
  works: { heading: string; sub: string; kinds: Record<string, string>; alt: string }
  compare: ServiceCompare
  formHeading: string
}

const messages = { en, ru, uz } as unknown as Record<'en' | 'ru' | 'uz', {
  servicesPage: { cluster: Record<string, RawService> }
}>

/** Pages that leave the price and the term out until there are figures (lib/prices). */
const FIGURES_ONLY: ReadonlySet<ServiceSlug> = new Set<ServiceSlug>(['logo'])

export function serviceContent(locale: string, slug: ServiceSlug): ServiceContent {
  const raw = messages[siteLocale(locale)].servicesPage.cluster[slug]
  const hide = FIGURES_ONLY.has(slug)
  return {
    metaTitle:       raw.metaTitle,
    metaDescription: raw.metaDescription,
    title:           raw.title,
    h1:              raw.h1 ?? raw.title,
    tagline:         raw.tagline,
    intro:           raw.intro,
    approach:        raw.approach,
    deliverables:    raw.deliverables,
    timeline:        hide ? null : raw.timeline,
    pricing:         hide ? null : raw.pricing,
    faq:             raw.faq.map(({ q, a }) => ({ q, a })),
  }
}

export function logoBlocks(locale: string): LogoBlocks {
  const raw = messages[siteLocale(locale)].servicesPage.cluster.logo as unknown as LogoBlocks
  return { works: raw.works, compare: raw.compare, formHeading: raw.formHeading }
}
