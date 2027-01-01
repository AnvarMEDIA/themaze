import { NextRequest, NextResponse } from 'next/server'
import { requireFinance } from '@/lib/finance/guard'
import { openBooks } from '@/lib/finance/openBooks'
import { buildProfitability } from '@/lib/finance/profitability'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const blocked = await requireFinance()
  if (blocked) return blocked

  const { projects, txns, clients, settings, period } = await openBooks(req.nextUrl.searchParams)
  return NextResponse.json(buildProfitability(projects, txns, clients, settings, period))
}
