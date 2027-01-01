import { NextRequest, NextResponse } from 'next/server'
import { requireFinance } from '@/lib/finance/guard'
import { getClient } from '@/lib/finance/data'
import { openBooks } from '@/lib/finance/openBooks'
import { buildClientSummary } from '@/lib/finance/clientSummary'

export const dynamic = 'force-dynamic'

interface Ctx { params: { id: string } }

export async function GET(req: NextRequest, { params }: Ctx) {
  const blocked = await requireFinance()
  if (blocked) return blocked

  const [client, { projects, txns, settings, books, now }] = await Promise.all([
    getClient(params.id), openBooks(req.nextUrl.searchParams),
  ])
  if (!client) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  return NextResponse.json(buildClientSummary(client, projects, txns, settings, now, books.from))
}
