import { NextRequest, NextResponse } from 'next/server'
import { requireFinance } from '@/lib/finance/guard'
import { postOccurrences } from '@/lib/finance/postRecurring'
import { RecurringPostSchema } from '@/lib/finance/validation'

export const dynamic = 'force-dynamic'

interface Ctx { params: { id: string } }

/** Record the due occurrences of a recurring payment: see lib/finance/postRecurring. */
export async function POST(req: NextRequest, { params }: Ctx) {
  const blocked = await requireFinance()
  if (blocked) return blocked

  const parsed = RecurringPostSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid data', details: parsed.error.flatten() }, { status: 400 })
  }

  const { found, created } = await postOccurrences(params.id, parsed.data.dates)
  if (!found) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  if (created.length === 0) {
    // Already recorded, or never due. Not an error the user needs to act on —
    // but it must not read as a successful posting either.
    return NextResponse.json({ error: 'already_posted', posted: 0 }, { status: 409 })
  }
  return NextResponse.json({ posted: created.length, transactions: created }, { status: 201 })
}
