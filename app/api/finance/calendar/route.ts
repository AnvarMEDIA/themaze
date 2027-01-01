import { NextRequest, NextResponse } from 'next/server'
import { requireFinance } from '@/lib/finance/guard'
import { monthIn } from '@/lib/finance/books'
import { openBooks } from '@/lib/finance/openBooks'
import { buildMonthLedger, currentMonth, normaliseMonth } from '@/lib/finance/calendar'

export const dynamic = 'force-dynamic'

/**
 * One month's ledger for the dashboard calendar.
 *
 * Scoped to a single month rather than returning the whole ledger: the payload
 * stays the same size in year five as in year one, and the day drill-down can
 * open without another round trip.
 */
export async function GET(req: NextRequest) {
  const blocked = await requireFinance()
  if (blocked) return blocked

  const { searchParams } = req.nextUrl
  const { txns, projects, clients, recurring, settings, books } = await openBooks(searchParams)
  const month = monthIn(normaliseMonth(searchParams.get('month'), currentMonth()), books)

  return NextResponse.json(
    buildMonthLedger(month, txns, projects, clients, recurring, settings),
  )
}
