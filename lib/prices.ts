import { pick, INTL_LOCALE, siteLocale } from './locale'
import type { ServiceSlug } from './services'

/**
 * Prices, terms and the rule about revisions: the one place they are kept.
 *
 * Everything that names a figure reads it from here: the service page, its
 * questions, its structured data, the Markdown twin and llms-full.txt. While
 * a value is null nothing about it is shown, and the service keeps the text
 * it has ("the price depends on…").
 *
 * To publish a price: `from` is the lowest price in US dollars, `days` the
 * term in working days, the shortest and the longest.
 *
 *   logo: { from: 500, days: [10, 15] },
 *
 * Only figures the studio has confirmed: they are what a client will hold
 * the studio to.
 */
export interface ServicePrice {
  from: number | null
  days: readonly [number, number] | null
}

export type PricedService = Extract<ServiceSlug, 'logo' | 'identity' | 'naming' | 'packaging' | 'branding'>
export type Prices = Record<PricedService, ServicePrice>

/** 'unlimited', a number of rounds, or null: agreed on before the work. */
export type Revisions = 'unlimited' | number | null

export const PRICES: Prices = {
  logo:      { from: null, days: null },
  identity:  { from: null, days: null },
  naming:    { from: null, days: null },
  packaging: { from: null, days: null },
  branding:  { from: null, days: null },
}

export const REVISIONS: Revisions = null

const NONE: ServicePrice = { from: null, days: null }

export function priceOf(slug: ServiceSlug, prices: Prices = PRICES): ServicePrice {
  return (prices as Partial<Record<ServiceSlug, ServicePrice>>)[slug] ?? NONE
}

/** The service as the subject of "… costs from", and the question about its price. */
const SUBJECT: Record<PricedService, Record<'en' | 'ru' | 'uz', { name: string; question: string }>> = {
  logo: {
    en: { name: 'A logo', question: 'How much does a logo cost?' },
    ru: { name: 'Логотип', question: 'Сколько стоит логотип?' },
    uz: { name: 'logotip', question: 'Logotip qancha turadi?' },
  },
  identity: {
    en: { name: 'A visual identity', question: 'How much does a visual identity cost?' },
    ru: { name: 'Фирменный стиль', question: 'Сколько стоит фирменный стиль?' },
    uz: { name: 'firma uslubi', question: 'Firma uslubi qancha turadi?' },
  },
  naming: {
    en: { name: 'Naming', question: 'How much does naming cost?' },
    ru: { name: 'Нейминг', question: 'Сколько стоит нейминг?' },
    uz: { name: 'neyming', question: 'Neyming qancha turadi?' },
  },
  packaging: {
    en: { name: 'Packaging design', question: 'How much does packaging design cost?' },
    ru: { name: 'Дизайн упаковки', question: 'Сколько стоит дизайн упаковки?' },
    uz: { name: 'qadoq dizayni', question: 'Qadoq dizayni qancha turadi?' },
  },
  branding: {
    en: { name: 'A complete brand', question: 'How much does branding cost?' },
    ru: { name: 'Брендинг под ключ', question: 'Сколько стоит брендинг под ключ?' },
    uz: { name: 'toʻliq brending', question: 'Toʻliq brending qancha turadi?' },
  },
}

const money = (locale: string, usd: number): string => {
  const n = new Intl.NumberFormat(siteLocale(locale) === 'en' ? 'en-US' : 'ru-RU').format(usd)
  return siteLocale(locale) === 'en' ? `$${n}` : `${n}\u00a0$`
}

export function priceQuestion(locale: string, slug: PricedService): string {
  return pick(locale, SUBJECT[slug]).question
}

/** "Логотип в MAZE Studio стоит от 500 $." */
export function priceSentence(locale: string, slug: ServiceSlug, price: ServicePrice): string | null {
  if (price.from === null || !(slug in SUBJECT)) return null
  const { name } = pick(locale, SUBJECT[slug as PricedService])
  const sum = money(locale, price.from)
  return pick(locale, {
    en: `${name} at MAZE Studio starts from ${sum}.`,
    ru: `${name} в MAZE Studio стоит от ${sum}.`,
    uz: `MAZE Studioda ${name} narxi ${sum} dan boshlanadi.`,
  })
}

/** "Срок: 10–15 рабочих дней." */
export function termSentence(locale: string, price: ServicePrice): string | null {
  if (price.days === null) return null
  const [least, most] = price.days
  const span = least === most ? `${most}` : `${least}–${most}`
  const form = new Intl.PluralRules(INTL_LOCALE[siteLocale(locale)]).select(most)
  return pick(locale, {
    en: `Timeline: ${span} working ${form === 'one' ? 'day' : 'days'}.`,
    ru: `Срок: ${span} ${form === 'one' ? 'рабочий день' : form === 'few' ? 'рабочих дня' : 'рабочих дней'}.`,
    uz: `Muddati: ${span} ish kuni.`,
  })
}

/** The rule about revisions, the same words wherever it is given. */
export function revisionsSentence(locale: string, revisions: Revisions = REVISIONS): string {
  if (revisions === 'unlimited') return pick(locale, {
    en: 'The number of revisions is not limited.',
    ru: 'Число правок не ограничено.',
    uz: 'Tuzatishlar soni cheklanmagan.',
  })
  if (revisions !== null) return pick(locale, {
    en: `Rounds of revisions included in the work: ${revisions}.`,
    ru: `Кругов правок входит в работу: ${revisions}.`,
    uz: `Ishga kiradigan tuzatish bosqichlari soni: ${revisions}.`,
  })
  return pick(locale, {
    en: 'How many rounds of changes are included, we agree before we start.',
    ru: 'Сколько кругов правок входит в работу, договариваемся заранее.',
    uz: 'Ishga necha bosqich tuzatish kirishini oldindan kelishib olamiz.',
  })
}
