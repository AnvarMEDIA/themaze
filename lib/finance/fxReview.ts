/**
 * The exchange rates already on the books: which rows still have none, and
 * which carry the rate of a day that is not theirs.
 *
 * Both ledgers together, the studio's and the personal one (MFC). They take
 * their rates from the same place and went wrong the same way.
 *
 * Server-only.
 */
import { listTransactions, lockTransactionRates } from './data'
import { listExpenses, lockExpenseRates } from '../mfc/data'
import { computeFxLocks, type FxLock, type PendingLock } from './fxLock'
import { unlockedRows } from './money'
import { getFinanceSettings } from './settings'
import type { Currency, FinanceSettings } from './types'

export type Ledger = 'finance' | 'mfc'

/** What the two ledgers have in common, as far as rates go. */
interface RatedRow extends Partial<FxLock> {
  ledger: Ledger
  id: string
  date: string
  currency: Currency
  amount: number
  /** What the row says about itself, for a person to recognise it by. */
  label: string
}

async function ratedRows(): Promise<RatedRow[]> {
  const [txns, expenses] = await Promise.all([listTransactions({ strict: true }), listExpenses({ strict: true })])
  const pick = (r: Partial<FxLock> & Pick<RatedRow, 'id' | 'date' | 'currency' | 'amount'>) => ({
    id: r.id, date: r.date, currency: r.currency, amount: r.amount,
    fxRate: r.fxRate, fxBase: r.fxBase, fxDate: r.fxDate, fxSource: r.fxSource,
  })
  return [
    ...txns.map((t) => ({ ledger: 'finance' as const, ...pick(t), label: t.category || t.note })),
    ...expenses.map((e) => ({ ledger: 'mfc' as const, ...pick(e), label: e.note })),
  ]
}

/** Write locks onto rows of either ledger: one write each, none for a ledger without any. */
async function writeLocks(found: Array<{ row: RatedRow; lock: FxLock }>): Promise<number> {
  const forLedger = (ledger: Ledger) => new Map<string, PendingLock>(
    found.filter((f) => f.row.ledger === ledger)
      .map(({ row, lock }) => [row.id, { currency: row.currency, date: row.date, lock }]),
  )
  const finance = forLedger('finance')
  const mfc = forLedger('mfc')
  return (finance.size > 0 ? await lockTransactionRates(finance) : 0)
       + (mfc.size > 0 ? await lockExpenseRates(mfc) : 0)
}

/* ── Rows without a rate ──────────────────────────────────────────────── */

export interface UnlockedOverview {
  baseCurrency: Currency
  total: number
  ledgers: Record<Ledger, number>
  byCurrency: Partial<Record<Currency, number>>
  earliest: string | null
  latest: string | null
}

export async function unlockedOverview(): Promise<UnlockedOverview> {
  const [rows, settings] = await Promise.all([ratedRows(), getFinanceSettings({ strict: true })])
  const open = unlockedRows(rows, settings)
  const byCurrency: Partial<Record<Currency, number>> = {}
  for (const r of open) byCurrency[r.currency] = (byCurrency[r.currency] ?? 0) + 1
  const dates = open.map((r) => r.date).filter(Boolean).sort()
  const mfc = open.filter((r) => r.ledger === 'mfc').length
  return {
    baseCurrency: settings.baseCurrency,
    total: open.length,
    ledgers: { finance: open.length - mfc, mfc },
    byCurrency,
    earliest: dates[0] ?? null,
    latest: dates[dates.length - 1] ?? null,
  }
}

export interface LockResult {
  locked: number
  /** Dates the bank has no rate for, or did not answer about: left open, not guessed. */
  unavailableDates: string[]
  /** Rows not reached in the time there was. */
  remaining: number
}

/** Give every row without a rate the one of its own day, oldest first. */
export async function lockOpenRows(deadline: number): Promise<LockResult> {
  const [rows, settings] = await Promise.all([ratedRows(), getFinanceSettings({ strict: true })])
  const open = unlockedRows(rows, settings).sort((a, b) => (a.date || '').localeCompare(b.date || ''))
  const find = await computeFxLocks(open, settings, deadline)

  const found: Array<{ row: RatedRow; lock: FxLock }> = []
  const unavailable = new Set<string>()
  let remaining = 0
  for (const row of open) {
    const lock = find(row)
    if (lock) found.push({ row, lock })
    else if (lock === null) unavailable.add(row.date)
    else remaining += 1
  }
  return { locked: await writeLocks(found), unavailableDates: [...unavailable].sort(), remaining }
}

/* ── Rows with another day's rate ─────────────────────────────────────── */

export interface RateProblem {
  ledger: Ledger
  id: string
  date: string
  currency: Currency
  amount: number
  label: string
  /**
   * `stale`: the bank's rate, but of an earlier day although this one has its
   * own. `settings`: the number from the settings, written while the bank did
   * not answer, or typed there on purpose; only the owner knows which.
   */
  reason: 'stale' | 'settings'
  was: { rate: number; date: string; value: number }
  now: { rate: number; date: string; value: number }
}

export interface RateReview {
  baseCurrency: Currency
  problems: RateProblem[]
  /** Rows whose rate was compared with the bank's. */
  checked: number
  /** Rows the bank did not answer about. */
  unanswered: number
  /** Rows not reached in the time there was. */
  remaining: number
}

/** Rates that could be another day's. One dated the row's own day cannot be. */
const inDoubt = (r: RatedRow, settings: FinanceSettings): boolean =>
  r.currency !== settings.baseCurrency && r.fxBase === settings.baseCurrency && !!r.fxRate &&
  (r.fxSource === 'cbu' ? r.fxDate !== r.date : settings.autoRates)

const refOf = (r: Pick<RatedRow, 'ledger' | 'id'>) => `${r.ledger}:${r.id}`

async function review(deadline: number, only?: Set<string>) {
  const [rows, settings] = await Promise.all([ratedRows(), getFinanceSettings({ strict: true })])
  const doubtful = rows
    .filter((r) => inDoubt(r, settings) && (!only || only.has(refOf(r))))
    .sort((a, b) => b.date.localeCompare(a.date))
  const find = await computeFxLocks(doubtful, { ...settings, autoRates: true }, deadline)

  const wrong: Array<{ row: RatedRow; lock: FxLock }> = []
  let checked = 0
  let unanswered = 0
  let remaining = 0
  for (const row of doubtful) {
    const lock = find(row)
    if (lock === undefined) { remaining += 1; continue }
    if (lock === null) { unanswered += 1; continue }
    checked += 1
    // Sunday's payment at Friday's rate is right, and so is its rate.
    if (Math.abs(lock.fxRate / row.fxRate! - 1) > 1e-9) wrong.push({ row, lock })
  }
  return { settings, wrong, checked, unanswered, remaining }
}

/** Compare the rates on the books with the bank's archive. Changes nothing. */
export async function reviewRates(deadline: number): Promise<RateReview> {
  const { settings, wrong, checked, unanswered, remaining } = await review(deadline)
  return {
    baseCurrency: settings.baseCurrency,
    problems: wrong.map(({ row, lock }) => ({
      ledger: row.ledger, id: row.id, date: row.date, currency: row.currency, amount: row.amount, label: row.label,
      reason: row.fxSource === 'cbu' ? 'stale' : 'settings',
      was: { rate: row.fxRate!, date: row.fxDate ?? row.date, value: row.amount * row.fxRate! },
      now: { rate: lock.fxRate, date: lock.fxDate, value: row.amount * lock.fxRate },
    })),
    checked,
    unanswered,
    remaining,
  }
}

/**
 * Put the right rate on the rows chosen from the review, by `ledger:id`. The
 * rates are looked up again here: the browser says which rows, never what
 * they are worth. `before` runs once there is something to write.
 */
export async function correctRates(
  refs: string[],
  deadline: number,
  before: () => Promise<unknown>,
): Promise<{ corrected: number; missed: number }> {
  const only = new Set(refs)
  const { wrong } = await review(deadline, only)
  if (wrong.length > 0) await before()
  const corrected = await writeLocks(wrong)
  return { corrected, missed: only.size - corrected }
}
