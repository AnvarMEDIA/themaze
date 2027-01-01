import { NextRequest, NextResponse } from 'next/server'
import { requireFinance } from '@/lib/finance/guard'
import { openBooks } from '@/lib/finance/openBooks'
import { buildForecast, DEFAULT_FORECAST_MONTHS } from '@/lib/finance/forecast'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const blocked = await requireFinance()
  if (blocked) return blocked

  const raw = Number(req.nextUrl.searchParams.get('months'))
  // buildForecast clamps the span; anything unparseable takes the default.
  const months = Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_FORECAST_MONTHS

  const { projects, txns, recurring, settings, books, now } = await openBooks(req.nextUrl.searchParams)
  return NextResponse.json(buildForecast(projects, txns, recurring, settings, months, now, books.from))
}
