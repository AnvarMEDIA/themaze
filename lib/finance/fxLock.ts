/**
 * Locking the exchange rate onto a transaction at the moment it is recorded.
 *
 * A payment of $1,000 received when the dollar stood at 11,900 was worth
 * 11,900,000 som. It is still worth 11,900,000 som next year, whatever the
 * dollar does. Converting at today's rate instead makes every historical
 * figure move under the studio's feet — last year's revenue, last quarter's
 * profit, the report they showed their accountant — and no statement ever
 * reproduces. So the rate is captured once, stored on the row, and never
 * recomputed.
 *
 * Server-only: reaches the CBU archive.
 */
import { getCbuRatesForDates, type DatedRates } from './cbuRates'
import { getFinanceSettings } from './settings'
import type { Currency, FinanceSettings, FinanceTransaction } from './types'

export interface FxLock {
  fxRate: number
  fxBase: Currency
  fxDate: string
  fxSource: 'cbu' | 'manual'
}

/** What decides a rate: the currency, and the day the money moved. */
export type RateFor = Pick<FinanceTransaction, 'currency' | 'date'>

type LockSettings = Pick<FinanceSettings, 'baseCurrency' | 'rates' | 'autoRates'>

const lockKey = (r: RateFor) => `${r.currency}|${r.date}`

/** The bank's rate for a row, as a lock; null when the bank has none for it. */
function bankLock(currency: Currency, base: Currency, dated: DatedRates | null): FxLock | null {
  if (!dated) return null
  // CBU quotes everything against the som, so a non-som base needs both legs.
  const inUzs = { UZS: 1, ...dated.rates } as Partial<Record<Currency, number>>
  const from = inUzs[currency]
  const to = inUzs[base]
  if (!from || !(from > 0) || !to || !(to > 0)) return null
  return { fxRate: from / to, fxBase: base, fxDate: dated.date, fxSource: 'cbu' }
}

/**
 * Work out the lock for each row, or null when none is needed or possible.
 *
 * Null means one of two things, and both are fine:
 *   - the row is already in the base currency, so there is nothing to convert;
 *   - the studio takes the bank's rates and the bank has not given one, so the
 *     honest answer is "not locked yet". The rate from settings is NOT written
 *     in its place: it is whatever number was typed there last, and once on
 *     the row it would pass for that day's rate for good.
 *
 * With auto-rates off the studio's own figure is the rate, and it is locked.
 *
 * `find(row)` is undefined for a row not reached before `deadline`.
 */
export async function computeFxLocks(
  rows: RateFor[],
  settings: LockSettings,
  deadline?: number,
): Promise<(row: RateFor) => FxLock | null | undefined> {
  const { baseCurrency: base, rates, autoRates } = settings
  const foreign = rows.filter((r) => r.currency !== base)

  if (!autoRates) {
    return ({ currency, date }) => {
      const rate = rates?.[currency]
      // Dated to the transaction, because that is the day it is being applied
      // to — it is their statement about that day.
      return currency !== base && rate && rate > 0
        ? { fxRate: rate, fxBase: base, fxDate: date, fxSource: 'manual' }
        : null
    }
  }

  const byDate = foreign.length > 0
    ? await getCbuRatesForDates(foreign.map((r) => r.date), deadline)
    : new Map<string, DatedRates | null>()
  const locks = new Map<string, FxLock | null>()
  for (const r of foreign) {
    if (byDate.has(r.date)) locks.set(lockKey(r), bankLock(r.currency, base, byDate.get(r.date) ?? null))
  }
  return (row) => (row.currency === base ? null : locks.get(lockKey(row)))
}

/** The locks for several rows about to be written, by the studio's settings. */
export async function locksFor(rows: RateFor[]): Promise<Array<FxLock | null>> {
  // Strictly: settings that could not be read would mean another base currency.
  const find = await computeFxLocks(rows, await getFinanceSettings({ strict: true }))
  return rows.map((r) => find(r) ?? null)
}

/** The lock for one row about to be written. */
export async function lockFor(row: RateFor): Promise<FxLock | null> {
  return (await locksFor([row]))[0]
}

/**
 * Whether an edit invalidates the rate already locked on a row.
 *
 * Only the currency and the date determine it. Correcting a typo in the date
 * genuinely changes which day's rate applies; editing the note does not, and
 * must not silently re-price a row that has been reported on.
 */
export function lockNeedsRefresh(
  before: RateFor,
  patch: Partial<RateFor>,
): boolean {
  if (patch.currency !== undefined && patch.currency !== before.currency) return true
  if (patch.date !== undefined && patch.date !== before.date) return true
  return false
}

/** A lock on its way to a stored row: written only while the row is still the one it was worked out for. */
export type PendingLock = RateFor & { lock: FxLock }

/**
 * The rows with these locks on them, and how many took one. A row whose
 * currency or date was edited in the meantime is left alone: its rate is
 * another one now.
 */
export function withLocks<T extends RateFor & { id: string; updatedAt: string }>(
  rows: T[],
  locks: Map<string, PendingLock>,
): { rows: T[]; applied: number } {
  const updatedAt = new Date().toISOString()
  let applied = 0
  const next = rows.map((row) => {
    const p = locks.get(row.id)
    if (!p || p.currency !== row.currency || p.date !== row.date) return row
    applied += 1
    return { ...row, ...p.lock, updatedAt }
  })
  return { rows: next, applied }
}
