import { NextRequest, NextResponse } from 'next/server'
import { requireFinance } from '@/lib/finance/guard'
import { openBooks } from '@/lib/finance/openBooks'
import { buildExpenseBreakdown } from '@/lib/finance/expenseBreakdown'

export const dynamic = 'force-dynamic'

/** Spending for a period, grouped by kind and by who was paid. */
export async function GET(req: NextRequest) {
  const blocked = await requireFinance()
  if (blocked) return blocked

  const { txns, settings, period } = await openBooks(req.nextUrl.searchParams)
  return NextResponse.json(buildExpenseBreakdown(txns, settings, period))
}
