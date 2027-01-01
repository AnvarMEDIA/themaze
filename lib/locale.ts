/**
 * The site's languages and the one way to choose between them.
 *
 * The site was English and Russian, and some 230 places said so as
 * `locale === 'ru' ? … : …` — which, with Uzbek added, would quietly have
 * shown English to every Uzbek reader. Code that needs a word per language
 * asks `pick(locale, { en, ru, uz })`, and the compiler holds it to all three.
 */
export const SITE_LOCALES = ['en', 'ru', 'uz'] as const
export type SiteLocale = (typeof SITE_LOCALES)[number]

/** A locale string from a route or a request, as one of the site's. */
export function siteLocale(locale: string | undefined): SiteLocale {
  return (SITE_LOCALES as readonly string[]).includes(locale ?? '') ? (locale as SiteLocale) : 'en'
}

/** The value for this locale. */
export function pick<T>(locale: string | undefined, values: Record<SiteLocale, T>): T {
  return values[siteLocale(locale)]
}

/**
 * One field in one language from its per-language values. Uzbek falls back
 * to Russian, then English (a reader in Tashkent reads Russian far more
 * often than English); Russian falls back to English; English to Russian.
 */
export function localized(locale: string | undefined, en?: string | null, ru?: string | null, uz?: string | null): string {
  const t = (v?: string | null) => v?.trim() ?? ''
  const l = siteLocale(locale)
  if (l === 'uz') return t(uz) || t(ru) || t(en)
  if (l === 'ru') return t(ru) || t(en)
  return t(en) || t(ru)
}

/** For Intl date and number formatting. */
export const INTL_LOCALE: Record<SiteLocale, string> = { en: 'en-GB', ru: 'ru-RU', uz: 'uz-Latn-UZ' }

const UZ_MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr']

/**
 * A date in the browser, in the reader's language. Browsers do not all carry
 * Uzbek month names (Chromium's own build prints "M12"), so Uzbek is spelt
 * out here, the way the server's full ICU writes it: "19-dekabr, 2026".
 */
export function formatBrowserDate(date: Date, locale: string | undefined, style: 'long' | 'short'): string {
  const l = siteLocale(locale)
  if (l === 'uz') {
    const d = date.getDate(), m = date.getMonth(), y = date.getFullYear()
    return style === 'long'
      ? `${d}-${UZ_MONTHS[m]}, ${y}`
      : `${String(d).padStart(2, '0')}.${String(m + 1).padStart(2, '0')}.${String(y).slice(-2)}`
  }
  return style === 'long'
    ? new Intl.DateTimeFormat(INTL_LOCALE[l], { day: 'numeric', month: 'long', year: 'numeric' }).format(date)
    : new Intl.DateTimeFormat(INTL_LOCALE[l], { day: '2-digit', month: '2-digit', year: '2-digit' }).format(date)
}

/** For og:locale and the like. */
export const OG_LOCALE: Record<SiteLocale, string> = { en: 'en_US', ru: 'ru_RU', uz: 'uz_UZ' }

/** The language's own name, for a reader who speaks it. */
export const LANGUAGE_NAME: Record<SiteLocale, string> = { en: 'English', ru: 'Русский', uz: 'Oʻzbekcha' }

/** Somebody's words in the quotation marks of the language: «…» in Russian, “…” in English and Uzbek. */
export function quoted(locale: string | undefined, text: string): string {
  const [open, close] = pick(locale, { en: ['“', '”'], ru: ['«', '»'], uz: ['“', '”'] })
  return `${open}${text}${close}`
}
