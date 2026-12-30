import { NextResponse } from 'next/server'
import { requireFinance } from '@/lib/finance/guard'
import { listFinanceCopies } from '@/lib/finance/backup'

export const dynamic = 'force-dynamic'

/** More than this in a list is not a choice, and the older ones are still kept. */
const SHOWN = 30

/** The copies kept on the server, newest first. */
export async function GET() {
  const blocked = await requireFinance()
  if (blocked) return blocked
  const copies = await listFinanceCopies()
  return NextResponse.json({
    lastNightly: copies.find((c) => c.reason === 'nightly')?.at ?? null,
    copies: copies.slice(0, SHOWN),
  })
}
