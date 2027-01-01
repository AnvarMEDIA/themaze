import { NextRequest, NextResponse } from 'next/server'
import { requireFinance } from '@/lib/finance/guard'
import { brokenLink, getRecurring, updateRecurring } from '@/lib/finance/data'
import { keepUnseenLink } from '@/lib/finance/openBooks'
import { deleteWithUndo } from '@/lib/finance/trash'
import { RecurringUpdateSchema, parsePatch } from '@/lib/finance/validation'

export const dynamic = 'force-dynamic'

interface Ctx { params: { id: string } }

export async function GET(_req: NextRequest, { params }: Ctx) {
  const blocked = await requireFinance()
  if (blocked) return blocked
  const row = await getRecurring(params.id)
  if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json(row)
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const blocked = await requireFinance()
  if (blocked) return blocked
  // parsePatch, not safeParse: a PATCH must touch only the fields it sent.
  const parsed = parsePatch(RecurringUpdateSchema, await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid data', details: parsed.error.flatten() }, { status: 400 })
  }
  const before = await getRecurring(params.id)
  if (!before) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const broken = await brokenLink(parsed.data, before)
  if (broken) return NextResponse.json({ error: `No such ${broken}` }, { status: 400 })
  const row = await updateRecurring(params.id, await keepUnseenLink(parsed.data, before))
  if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json(row)
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const blocked = await requireFinance()
  if (blocked) return blocked
  const undo = await deleteWithUndo('recurring', params.id)
  if (!undo) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json({ ok: true, undo })
}
