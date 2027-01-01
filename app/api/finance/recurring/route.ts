import { NextRequest, NextResponse } from 'next/server'
import { requireFinance } from '@/lib/finance/guard'
import { CURRENT, inBooks } from '@/lib/finance/books'
import { brokenLink, listProjects, listRecurring, createRecurring } from '@/lib/finance/data'
import { RecurringSchema } from '@/lib/finance/validation'

export const dynamic = 'force-dynamic'

export async function GET() {
  const blocked = await requireFinance()
  if (blocked) return blocked
  const [recurring, projects] = await Promise.all([listRecurring(), listProjects()])
  return NextResponse.json(inBooks({ recurring, projects }, CURRENT).recurring)
}

export async function POST(req: NextRequest) {
  const blocked = await requireFinance()
  if (blocked) return blocked
  const parsed = RecurringSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid data', details: parsed.error.flatten() }, { status: 400 })
  }
  const broken = await brokenLink(parsed.data)
  if (broken) return NextResponse.json({ error: `No such ${broken}` }, { status: 400 })
  return NextResponse.json(await createRecurring(parsed.data), { status: 201 })
}
