import { NextRequest, NextResponse } from 'next/server'
import { requireFinance } from '@/lib/finance/guard'
import { inBooks } from '@/lib/finance/books'
import { brokenLink, listProjects, listTransactions, createProject } from '@/lib/finance/data'
import { askedBooks } from '@/lib/finance/openBooks'
import { ProjectSchema } from '@/lib/finance/validation'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const blocked = await requireFinance()
  if (blocked) return blocked
  const [txns, projects] = await Promise.all([listTransactions(), listProjects()])
  return NextResponse.json(inBooks({ txns, projects }, askedBooks(req.nextUrl.searchParams)).projects)
}

export async function POST(req: NextRequest) {
  const blocked = await requireFinance()
  if (blocked) return blocked
  const parsed = ProjectSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid data', details: parsed.error.flatten() }, { status: 400 })
  }
  const broken = await brokenLink(parsed.data)
  if (broken) return NextResponse.json({ error: `No such ${broken}` }, { status: 400 })
  const project = await createProject(parsed.data)
  return NextResponse.json(project, { status: 201 })
}
