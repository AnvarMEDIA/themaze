import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireFinance } from '@/lib/finance/guard'
import { saveFinanceCopy } from '@/lib/finance/backup'
import { correctRates, reviewRates } from '@/lib/finance/fxReview'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/** Time for asking the bank, leaving some for the copy and the writing. */
const ASK_FOR = 40_000

/**
 * Rates written for another day (see getCbuRatesForDates on how that used to
 * happen). GET compares the books with the bank's archive and lists the rows
 * that differ, changing nothing; POST corrects the rows it is given, after
 * saving a copy of everything as it was.
 */
export async function GET() {
  const blocked = await requireFinance()
  if (blocked) return blocked
  return NextResponse.json(await reviewRates(Date.now() + ASK_FOR))
}

const CorrectSchema = z.object({
  rows: z.array(z.string().regex(/^(finance|mfc):.{1,64}$/)).min(1).max(5000),
})

export async function POST(req: NextRequest) {
  const blocked = await requireFinance()
  if (blocked) return blocked
  const parsed = CorrectSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Invalid data' }, { status: 400 })
  return NextResponse.json(
    await correctRates(parsed.data.rows, Date.now() + ASK_FOR, () => saveFinanceCopy('before-rates')),
  )
}
