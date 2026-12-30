import { NextResponse } from 'next/server'
import { requireFinance } from '@/lib/finance/guard'
import { lockOpenRows, unlockedOverview } from '@/lib/finance/fxReview'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/** Time for asking the bank, leaving some for writing what it said. */
const ASK_FOR = 40_000

/**
 * Settling the exchange rate on rows that have none: recorded before rates
 * were locked, or while the bank did not answer. The studio's ledger and the
 * personal one alike.
 *
 * Until a row carries the rate from its own day, its base-currency value is
 * recomputed from today's market every time a report is opened — which is
 * exactly the drift this endpoint exists to stop. Backfilling reads the CBU's
 * published rate for each row's date and writes it in, after which that row's
 * value never changes again.
 *
 * A date the CBU cannot supply is LEFT ALONE and reported. A rate we could not
 * obtain must stay unknown rather than become a guess in the books.
 */
export async function GET() {
  const blocked = await requireFinance()
  if (blocked) return blocked
  return NextResponse.json(await unlockedOverview())
}

export async function POST() {
  const blocked = await requireFinance()
  if (blocked) return blocked
  return NextResponse.json(await lockOpenRows(Date.now() + ASK_FOR))
}
