import { defineRouting } from 'next-intl/routing'

/** How long the language chosen with the switcher is remembered: a year, not until the browser closes. */
export const LANGUAGE_COOKIE_AGE = 60 * 60 * 24 * 365

export const routing = defineRouting({
  locales: ['en', 'ru', 'uz'] as const,
  defaultLocale: 'en',
  /** Default locale (en) has no prefix in URL: / instead of /en */
  localePrefix: 'as-needed',
  localeCookie: { maxAge: LANGUAGE_COOKIE_AGE },
})
