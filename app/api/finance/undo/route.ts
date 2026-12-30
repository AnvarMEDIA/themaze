import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireFinance } from '@/lib/finance/guard'
import { undoDelete } from '@/lib/finance/trash'

export const dynamic = 'force-dynamic'

const UndoSchema = z.object({ id: z.string().min(1).max(64) })

/** Put back what a DELETE took away, by the id it answered with. Finance and MFC alike. */
export async function POST(req: NextRequest) {
  const blocked = await requireFinance()
  if (blocked) return blocked
  const parsed = UndoSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Invalid data' }, { status: 400 })
  if (!(await undoDelete(parsed.data.id))) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json({ ok: true })
}
