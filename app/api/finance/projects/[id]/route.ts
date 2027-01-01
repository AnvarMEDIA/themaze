import { NextRequest, NextResponse } from 'next/server'
import { requireFinance } from '@/lib/finance/guard'
import { projectDay } from '@/lib/finance/books'
import { brokenLink, getProject, updateProject } from '@/lib/finance/data'
import { sealedAnswer } from '@/lib/finance/openBooks'
import { deleteWithUndo } from '@/lib/finance/trash'
import { ProjectUpdateSchema, parsePatch } from '@/lib/finance/validation'

export const dynamic = 'force-dynamic'

interface Ctx { params: { id: string } }

export async function GET(_req: NextRequest, { params }: Ctx) {
  const blocked = await requireFinance()
  if (blocked) return blocked
  const project = await getProject(params.id)
  if (!project) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json(project)
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const blocked = await requireFinance()
  if (blocked) return blocked
  // parsePatch, not safeParse: a PATCH must touch only the fields it sent.
  const parsed = parsePatch(ProjectUpdateSchema, await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid data', details: parsed.error.flatten() }, { status: 400 })
  }
  const before = await getProject(params.id)
  if (!before) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const sealed = sealedAnswer(projectDay(before), before.createdAt)
  if (sealed) return sealed
  const broken = await brokenLink(parsed.data, before)
  if (broken) return NextResponse.json({ error: `No such ${broken}` }, { status: 400 })
  const project = await updateProject(params.id, parsed.data)
  if (!project) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json(project)
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const blocked = await requireFinance()
  if (blocked) return blocked
  const before = await getProject(params.id)
  const sealed = before && sealedAnswer(projectDay(before), before.createdAt)
  if (sealed) return sealed
  const undo = await deleteWithUndo('project', params.id)
  if (!undo) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json({ ok: true, undo })
}
