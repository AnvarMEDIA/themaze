/**
 * Turning due occurrences of a recurring payment into ledger rows.
 *
 * The caller sends the exact dates it showed on screen, and every one is
 * checked again against what is due right now. A duplicate request (a double
 * click, a retry) finds nothing due and records nothing.
 *
 * Two writes are involved: the rows, then the schedule's next date. If the
 * second one fails the rows are already there, so `createTransactions` leaves
 * out an occurrence that is on the books, and the next attempt only moves the
 * date on.
 */
import { createTransactions, getRecurring, setRecurringNextDate } from './data'
import { locksFor } from './fxLock'
import { advanceAfter, dueDates } from './recurring'
import type { FinanceTransaction } from './types'

export async function postOccurrences(
  id: string,
  wanted: string[],
): Promise<{ found: boolean; created: FinanceTransaction[] }> {
  const rec = await getRecurring(id)
  if (!rec) return { found: false, created: [] }

  // Only ever a CONTIGUOUS run from the oldest due date. `nextDate` is a
  // single watermark, so honouring a request for the 1st and the 3rd but not
  // the 2nd would move it past the 2nd and lose that one silently.
  const asked = new Set(wanted)
  const dates: string[] = []
  for (const d of dueDates(rec).dates) {
    if (!asked.has(d)) break
    dates.push(d)
  }
  if (dates.length === 0) return { found: true, created: [] }

  // Each occurrence is locked to ITS OWN date: a retainer posted for three
  // catch-up months must use each month's rate, not today's for all three.
  const locks = await locksFor(dates.map((date) => ({ currency: rec.currency, date })))

  const created = await createTransactions(
    dates.map((date, i) => ({
      ...(locks[i] ?? {}),
      type: rec.type,
      // Stamped with its schedule so the forecast can tell a committed cost
      // from an ad-hoc one, and the duplicate check doesn't flag a retainer
      // for repeating, which is what a retainer is for.
      recurringId: rec.id,
      projectId: rec.projectId,
      clientId: rec.clientId,
      amount: rec.amount,
      currency: rec.currency,
      date,
      method: rec.method,
      category: rec.category || rec.title,
      note: rec.note,
    })),
  )

  await setRecurringNextDate(id, advanceAfter(rec, dates[dates.length - 1]))
  return { found: true, created }
}
