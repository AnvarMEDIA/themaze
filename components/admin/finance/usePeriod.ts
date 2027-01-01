'use client'

import { useEffect, useState } from 'react'
import type { Books } from '@/lib/finance/books'
import { isOffered, type PeriodValue } from './PeriodPicker'

const DEFAULT_PERIOD: PeriodValue = { preset: 'year', from: '', to: '' }

/**
 * The period the Dashboard and the Reports look at. One for both, and
 * remembered, so that moving between them does not silently change the months;
 * an archived year has its own. Null until what was remembered is known.
 */
export function usePeriod(books: Books): [PeriodValue | null, (p: PeriodValue) => void] {
  const [period, setPeriod] = useState<PeriodValue | null>(null)
  const key = `maze_finance_period${books.year === null ? '' : `_${books.year}`}`

  useEffect(() => {
    let known = DEFAULT_PERIOD
    try {
      const p = JSON.parse(window.localStorage.getItem(key) ?? 'null') as PeriodValue | null
      if (p?.preset) known = { preset: p.preset, from: p.from ?? '', to: p.to ?? '' }
    } catch { /* ignore */ }
    // One remembered from before these books were opened would show nothing.
    setPeriod(isOffered(known, books) ? known : DEFAULT_PERIOD)
  }, [key, books])

  const change = (p: PeriodValue) => {
    setPeriod(p)
    try { window.localStorage.setItem(key, JSON.stringify(p)) } catch { /* ignore */ }
  }
  return [period, change]
}
