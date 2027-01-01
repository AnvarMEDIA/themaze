import { NextRequest, NextResponse } from 'next/server'
import { requireFinance } from '@/lib/finance/guard'
import { buildSummary } from '@/lib/finance/stats'
import { openBooks } from '@/lib/finance/openBooks'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const blocked = await requireFinance()
  if (blocked) return blocked

  return NextResponse.json(buildSummary(await openBooks(req.nextUrl.searchParams)))
}
