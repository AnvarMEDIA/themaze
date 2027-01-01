/**
 * The panel speaks English and Russian. Both are written side by side where
 * the words are used — `say('Projects', 'Проекты')` — so neither can be
 * forgotten. Finance and MFC keep their dictionary (lib/finance/i18n) and
 * follow the same choice.
 *
 * The choice is a cookie, so the server writes the first page in the right
 * language and the endpoints answer in it too. Pure: no React, no Next.
 */
export type AdminLang = 'en' | 'ru'
export const ADMIN_LANGS: readonly AdminLang[] = ['en', 'ru']
export const ADMIN_LANG_COOKIE = 'maze_admin_lang'

/** Words kept in a table: English, then Russian. Read with `say(...pair)`. */
export type Two = readonly [en: string, ru: string]
export type Say = (en: string, ru: string) => string

export const SAY: Record<AdminLang, Say> = { en: (en) => en, ru: (_, ru) => ru }
export const LOCALE: Record<AdminLang, string> = { en: 'en-US', ru: 'ru-RU' }

export const isAdminLang = (v: unknown): v is AdminLang => v === 'en' || v === 'ru'

/** The language chosen with the switch; before anybody has chosen, the one the browser asks for. */
export function pickLang(chosen: string | null | undefined, accept?: string | null): AdminLang {
  if (isAdminLang(chosen)) return chosen
  return /^\s*(ru|uz|kk|ky|tg|be|uk)\b/i.test(accept ?? '') ? 'ru' : 'en'
}

/** "1 project, 2 projects" and «1 проект, 2 проекта, 5 проектов»: the word alone. */
export function word(lang: AdminLang, n: number, en: readonly [one: string, many: string], ru: readonly [one: string, few: string, many: string]): string {
  if (lang === 'en') return Math.abs(n) === 1 ? en[0] : en[1]
  const tens = Math.abs(n) % 100
  const ones = tens % 10
  if (tens > 10 && tens < 20) return ru[2]
  return ones === 1 ? ru[0] : ones > 1 && ones < 5 ? ru[1] : ru[2]
}
