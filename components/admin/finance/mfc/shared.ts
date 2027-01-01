'use client'

import { txBase } from '@/lib/finance/money'
import { resolvePeriod, type Period } from '@/lib/finance/period'
import type { FinanceSettings } from '@/lib/finance/types'
import type { MfcCategory, MfcExpense } from '@/lib/mfc/types'
import type { PeriodValue } from '../PeriodPicker'

/**
 * A category's label in the panel's current language, falling back to the
 * other one rather than rendering an empty chip — `nameRu` is optional, and a
 * blank row is worse than a row in the wrong language.
 */
export function catLabel(
  c: { name: string; nameRu: string } | undefined | null,
  lang: string,
  fallback: string,
): string {
  if (!c) return fallback
  const ru = c.nameRu?.trim()
  const en = c.name?.trim()
  return (lang === 'ru' ? ru || en : en || ru) || fallback
}

/** Today / yesterday as calendar strings, read with LOCAL fields. */
export function todayIso(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`
}

export function yesterdayIso(now: Date = new Date()): string {
  const d = new Date(now)
  d.setDate(d.getDate() - 1)
  return todayIso(d)
}

/** "Today" / "Yesterday" / 14 Mar — a date a person reads, not an ISO string. */
export function friendlyDate(
  date: string,
  locale: string,
  labels: { today: string; yesterday: string },
  now: Date = new Date(),
): string {
  if (date === todayIso(now)) return labels.today
  if (date === yesterdayIso(now)) return labels.yesterday
  // Built from the parts, never `new Date(date)` — that parses as UTC midnight
  // and can render the previous day west of Greenwich.
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(locale, { day: 'numeric', month: 'short' })
}

export interface DayOfExpenses { date: string; rows: MfcExpense[]; total: number }

/**
 * The ledger by day, each with its total in the base currency. The total is the
 * point: single amounts say what was bought, "Tuesday: 340 000" is the line
 * that changes behaviour.
 */
export function byDay(expenses: MfcExpense[], settings: FinanceSettings): DayOfExpenses[] {
  const out: DayOfExpenses[] = []
  for (const e of expenses) {
    const value = txBase(e, settings).value ?? 0
    const last = out[out.length - 1]
    if (last?.date === e.date) { last.rows.push(e); last.total += value }
    else out.push({ date: e.date, rows: [e], total: value })
  }
  return out
}

/**
 * The whole list with one category moved a step past its neighbour ON SCREEN,
 * or null when there is nowhere to go. Archived ones hold their places in the
 * list while hidden: a step past one of those changed nothing anyone could see.
 */
export function moveCategory(
  all: MfcCategory[], id: string, dir: -1 | 1, isShown: (c: MfcCategory) => boolean,
): MfcCategory[] | null {
  const ordered = [...all].sort((a, b) => a.order - b.order)
  const shown = ordered.filter(isShown)
  const at = shown.findIndex((c) => c.id === id)
  const neighbour = shown[at + dir]
  if (at < 0 || !neighbour) return null
  const rest = ordered.filter((c) => c.id !== id)
  rest.splice(rest.indexOf(neighbour) + (dir > 0 ? 1 : 0), 0, shown[at])
  return rest.map((c, order) => ({ ...c, order }))
}

/* ── reporting window ───────────────────────────────────────────────────── */

/**
 * Turn the picker's value into a window with real dates in it.
 *
 * The picker only records WHICH preset is selected — `from` and `to` stay
 * empty until someone opens the custom range. Two things went wrong with
 * that. Passing it to `inPeriod` filtered nothing, because an empty bound
 * means "unbounded", so every preset on the expenses screen listed the whole
 * ledger. And sending the bare preset name to the API let a UTC server decide
 * what "this month" means, which is the previous month for the first five
 * hours of every Tashkent day.
 *
 * Resolving here fixes both: the browser knows what day it is where the user
 * is, and the resolved dates are what both the filter and the API get.
 */
export function resolveWindow(v: PeriodValue, now: Date = new Date()): Period {
  if (v.preset === 'custom') return { from: v.from, to: v.to, preset: 'custom' }
  return resolvePeriod(v.preset, now)
}

/**
 * The query string for a resolved window. Carries the dates, the preset that
 * produced them (so the server can still step back one calendar month for the
 * "vs previous period" figure) and the browser's own date.
 */
export function windowQuery(w: Period, now: Date = new Date()): string {
  const q = new URLSearchParams()
  if (w.from) q.set('from', w.from)
  if (w.to) q.set('to', w.to)
  q.set('preset', w.preset)
  q.set('today', todayIso(now))
  return q.toString()
}
