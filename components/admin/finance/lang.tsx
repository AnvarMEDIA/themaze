'use client'

import { FIN_LANGS, FIN_LOCALE, monthShort, translate, type FinLang } from '@/lib/finance/i18n'
import type { PaymentMethod, ProjectStatus } from '@/lib/finance/types'
import { useAdminLang } from '../lang'

interface Words {
  lang: FinLang
  locale: string
  t: (key: string, vars?: Record<string, string | number>) => string
  tStatus: (s: ProjectStatus | string) => string
  tMethod: (m: PaymentMethod | string) => string
  month: (index0: number) => string
  /** Label for an expense kind (or the unclassified bucket). */
  tKind: (k: string) => string
}

const wordsIn = (lang: FinLang): Words => ({
  lang,
  locale: FIN_LOCALE[lang],
  t: (key, vars) => translate(lang, key, vars),
  tStatus: (s) => translate(lang, `status.${s}`),
  tMethod: (m) => translate(lang, `method.${m}`),
  month: (i) => monthShort(lang, i),
  tKind: (k) => translate(lang, k === 'unclassified' ? 'exp.unclassified' : `kind.${k}`),
})

// Made once: a function that is new on every render would start every effect that reads it again.
const WORDS = Object.fromEntries(FIN_LANGS.map((l) => [l, wordsIn(l)])) as Record<FinLang, Words>

/** The dictionary of Finance and MFC, in the language chosen for the whole panel. */
export const useFinanceLang = (): Words => WORDS[useAdminLang().lang]
