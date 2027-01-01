'use client'

import { currentMonth } from '@/lib/finance/calendar'
import { monthIn, type Books } from '@/lib/finance/books'

/**
 * The month the Calendar tab is looking at.
 *
 * Shared by the dashboard chart (which links into the tab) and the tab itself,
 * so clicking July on the chart and then opening the tab directly can't land
 * on different months. localStorage is the memory; the `?month=` parameter is
 * an explicit override for a link. An archived year has a memory of its own.
 */
const keyOf = ({ year }: Books) => `maze_finance_cal_month${year === null ? '' : `_${year}`}`

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/

/** Remembered month, or the one these books stand at. Safe to call before hydration. */
export function readCalMonth(books: Books): string {
  let known = currentMonth()
  try {
    const m = window.localStorage.getItem(keyOf(books))
    if (isValidMonth(m)) known = m
  } catch { /* private mode, or no storage */ }
  return monthIn(known, books)
}

export function writeCalMonth(month: string, books: Books): void {
  try { window.localStorage.setItem(keyOf(books), month) } catch { /* ignore */ }
}

export function isValidMonth(m: string | null | undefined): m is string {
  return !!m && MONTH_RE.test(m)
}

/** The Calendar tab for a given month: a path for `href` of useBooks. */
export const calendarPath = (month: string) => `/calendar?month=${month}`
