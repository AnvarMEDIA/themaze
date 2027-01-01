import en from '@/messages/en.json'
import ru from '@/messages/ru.json'
import uz from '@/messages/uz.json'
import { siteLocale } from './locale'
import type { ServiceSlug } from './services'
import {
  PRICES, REVISIONS, priceOf, priceQuestion, priceSentence, revisionsSentence, termSentence,
  type PricedService, type Prices, type Revisions,
} from './prices'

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
  /** The lowest price in US dollars, for the structured data. */
  priceFrom:       number | null
}

type RawService = Omit<ServiceContent, 'h1' | 'faq' | 'timeline' | 'pricing' | 'priceFrom'> & {
  h1?: string
  /** The title once the page has both a price and a term. */
  metaTitlePriced?: string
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
  servicesPage: { cluster: Record<string, RawService>; faqItems: ServiceFaq[] }
}>

/** Pages that leave the price and the term out until there are figures (lib/prices). */
const FIGURES_ONLY: ReadonlySet<ServiceSlug> = new Set<ServiceSlug>(['logo'])

const INCLUDED = { en: 'Included', ru: 'В работу входит', uz: 'Ishga kiradi' }

/** "Several ideas; the finished logo; …": the list of what you get, in a sentence. */
const inOneLine = (items: string[]) =>
  items.map((s) => (/^\p{Lu}\p{Ll}/u.test(s) ? s[0].toLowerCase() + s.slice(1) : s)).join('; ')

/**
 * A service in one language, with its price and term when there are some:
 * the figure comes first, then what the text says it depends on, and the
 * first question on the page is the one about the price.
 *
 * `written` are the questions written in the panel (lib/seoSettings), in
 * place of the page's own; the one about the price is still made here.
 */
export function serviceContent(locale: string, slug: ServiceSlug, prices: Prices = PRICES, written?: ServiceFaq[]): ServiceContent {
  const raw   = messages[siteLocale(locale)].servicesPage.cluster[slug]
  const price = priceOf(slug, prices)
  const cost  = priceSentence(locale, slug, price)
  const term  = termSentence(locale, price)
  const block = (figure: string | null, text: string) =>
    figure ? `${figure} ${text}` : FIGURES_ONLY.has(slug) ? null : text

  const questions = written ? [...written] : serviceQuestions(locale, slug, prices)
  if (cost) questions.unshift({
    q: priceQuestion(locale, slug as PricedService),
    a: [cost, term, `${INCLUDED[siteLocale(locale)]}: ${inOneLine(raw.deliverables)}.`, raw.pricing].filter(Boolean).join(' '),
  })

  return {
    metaTitle:       cost && term && raw.metaTitlePriced ? raw.metaTitlePriced : raw.metaTitle,
    metaDescription: raw.metaDescription,
    title:           raw.title,
    h1:              raw.h1 ?? raw.title,
    tagline:         raw.tagline,
    intro:           raw.intro,
    approach:        raw.approach,
    deliverables:    raw.deliverables,
    timeline:        block(term, raw.timeline),
    pricing:         block(cost, raw.pricing),
    faq:             questions,
    priceFrom:       price.from,
  }
}

/** The questions in the message files: without the general one about the price once there is a price. */
export function serviceQuestions(locale: string, slug: ServiceSlug, prices: Prices = PRICES): ServiceFaq[] {
  const priced = priceSentence(locale, slug, priceOf(slug, prices)) !== null
  return messages[siteLocale(locale)].servicesPage.cluster[slug].faq
    .filter((f) => !(priced && f.about === 'price')).map(({ q, a }) => ({ q, a }))
}

/** The questions on /services, with the rule about revisions put in. */
export function generalFaq(locale: string, revisions: Revisions = REVISIONS): ServiceFaq[] {
  return messages[siteLocale(locale)].servicesPage.faqItems
    .map(({ q, a }) => ({ q, a: a.replace('{revisions}', revisionsSentence(locale, revisions)) }))
}

export function logoBlocks(locale: string): LogoBlocks {
  const raw = messages[siteLocale(locale)].servicesPage.cluster.logo as unknown as LogoBlocks
  return { works: raw.works, compare: raw.compare, formHeading: raw.formHeading }
}
