import { LOCALE, SAY, word, type AdminLang, type Two } from '@/lib/admin/lang'
import { tone, type AdminColor } from '@/lib/admin/theme'
import { DIRECT_SOURCE, type Channel } from '@/lib/stats/model'
import { rangeLabel, shortDay } from '@/lib/stats/periods'
import { useAdminLang } from '../lang'

/**
 * How the statistics screen writes numbers, dates and names, and the
 * colours its charts are drawn in.
 */

const lifted = (of: AdminColor) => `color-mix(in srgb, ${tone(of)} 78%, ${tone('ink')})`

// Blue for people and views, green for requests. "Lift" is the hovered or
// focused column. Both have their name in the legend and in the readout.
export const PEOPLE = { color: tone('blue'), lift: lifted('blue') }
export const LEADS = { color: tone('green'), lift: lifted('green') }
/** A change for the better: always with an arrow and a number, never colour alone. */
export const GOOD = tone('green')
/** The mark of an earlier day's value on a chart: neutral, a note on the chart rather than a series of its own. */
export const REFERENCE = tone('ink')

export const card = 'rounded-adm-lg bg-adm-panel p-4 sm:p-5'
export const cardTitle = 'text-[20px] font-light leading-tight tracking-[-0.01em] text-adm-ink'

export const hh = (h: number) => `${String(h).padStart(2, '0')}:00`

/** A share of a total; "<1%" rather than a zero that is not one. */
export function share(count: number, total: number): string {
  if (!total) return ''
  const p = (count / total) * 100
  return p > 0 && p < 1 ? '<1%' : `${Math.round(p)}%`
}

/** Clean axis steps: 0 / 500 / 1 000 / 1 500, whole numbers only. */
export function niceScale(max: number, count = 3): { top: number; ticks: number[] } {
  if (max <= 0) return { top: 1, ticks: [0] }
  const raw = max / count
  const pow = 10 ** Math.floor(Math.log10(raw))
  const step = Math.max(1, [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? raw)
  const top = Math.ceil(max / step) * step
  const ticks: number[] = []
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(Math.round(v))
  return { top, ticks }
}

const WEEKDAYS: readonly Two[] = [
  ['Sunday', 'воскресенье'], ['Monday', 'понедельник'], ['Tuesday', 'вторник'], ['Wednesday', 'среда'],
  ['Thursday', 'четверг'], ['Friday', 'пятница'], ['Saturday', 'суббота'],
]
const WEEKDAYS_SHORT: readonly Two[] = [['Sun', 'вс'], ['Mon', 'пн'], ['Tue', 'вт'], ['Wed', 'ср'], ['Thu', 'чт'], ['Fri', 'пт'], ['Sat', 'сб']]
const DEVICES: Record<string, Two> = { mobile: ['Phone', 'Телефон'], desktop: ['Computer', 'Компьютер'], tablet: ['Tablet', 'Планшет'] }
const SITE_LANGS: Record<string, string> = { ru: 'Русский', en: 'English', uz: 'O‘zbekcha' }
/** The site's own sections; a project or an article is named by the page (its title). */
const PAGES: Record<string, Two> = {
  '/': ['Home', 'Главная'], '/portfolio': ['Portfolio', 'Портфолио'], '/services': ['Services', 'Услуги'], '/about': ['About', 'О студии'],
  '/contact': ['Contact', 'Контакты'], '/brief': ['Brief', 'Бриф'], '/insights': ['Insights', 'Статьи'], '/internship': ['Internship', 'Стажировка'],
}
const CHANNELS: Record<Channel, Two> = {
  ads: ['Ads', 'Реклама'], campaign: ['Campaigns', 'Кампании'], ai: ['AI assistants', 'ИИ-ассистенты'], search: ['Search', 'Поиск'],
  social: ['Social networks', 'Соцсети'], referral: ['Links from sites', 'Ссылки с сайтов'], direct: ['Direct visits', 'Прямые заходы'],
}

const dayIndex = (iso: string) => new Date(`${iso}T12:00:00Z`).getUTCDay()

/** Everything that is written differently in Russian and in English: numbers, dates, words after a number, names. */
function wordsIn(lang: AdminLang) {
  const say = SAY[lang]
  const nf = new Intl.NumberFormat(LOCALE[lang])
  let regions: Intl.DisplayNames | null = null
  try { regions = new Intl.DisplayNames([lang], { type: 'region' }) } catch { /* the codes, then */ }

  const fmt = (n: number) => nf.format(n)
  const viewsWord = (n: number) => word(lang, n, ['view', 'views'], ['просмотр', 'просмотра', 'просмотров'])
  const leadsWord = (n: number) => word(lang, n, ['request', 'requests'], ['заявка', 'заявки', 'заявок'])
  const named = (table: Record<string, Two>, key: string) => (table[key] ? say(...table[key]) : undefined)
  return {
    lang, say, fmt, viewsWord, leadsWord,
    /** A fraction as the language writes it: 1,7 and 1.7. */
    decimal: (n: number) => (lang === 'ru' ? String(n).replace('.', ',') : String(n)),
    people: (n: number) => (lang === 'ru' ? `${fmt(n)} чел.` : `${fmt(n)} ${n === 1 ? 'person' : 'people'}`),
    views: (n: number) => `${fmt(n)} ${viewsWord(n)}`,
    leads: (n: number) => `${fmt(n)} ${leadsWord(n)}`,
    axisTick: (v: number) => (v >= 10_000 ? `${fmt(Math.round(v / 1000))}${say('k', ' тыс.')}` : fmt(v)),
    weekday: (iso: string) => say(...WEEKDAYS[dayIndex(iso)]),
    weekdayShort: (iso: string) => say(...WEEKDAYS_SHORT[dayIndex(iso)]),
    day: (iso: string, today: string) => shortDay(iso, today, lang),
    range: (from: string, to: string, today: string) => rangeLabel(from, to, today, lang),
    device: (key: string) => named(DEVICES, key) ?? key,
    siteLang: (key: string) => SITE_LANGS[key] ?? key,
    page: (path: string) => named(PAGES, path),
    channel: (key: string) => named(CHANNELS, key) ?? key,
    /** Where a visit came from: a site's name as it is, or the words for a visit from nowhere. */
    source: (key: string) => (key === DIRECT_SOURCE ? say(...CHANNELS.direct) : key),
    /** A country by its ISO code; XX is a visit whose country the host could not tell. */
    country: (code: string) => {
      if (code === 'XX') return say('Not known', 'Не определена')
      try { return regions?.of(code) ?? code } catch { return code }
    },
  }
}
export type Words = ReturnType<typeof wordsIn>

const WORDS: Partial<Record<AdminLang, Words>> = {}
/** The same words for as long as the language stays. */
export function useWords(): Words {
  const { lang } = useAdminLang()
  return (WORDS[lang] ??= wordsIn(lang))
}
