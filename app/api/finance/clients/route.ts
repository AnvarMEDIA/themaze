import { NextRequest, NextResponse } from 'next/server'
import { requireFinance } from '@/lib/finance/guard'
import { inBooks } from '@/lib/finance/books'
import { listClients, listProjects, listTransactions, createClient } from '@/lib/finance/data'
import { askedBooks } from '@/lib/finance/openBooks'
import { ClientSchema } from '@/lib/finance/validation'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const blocked = await requireFinance()
  if (blocked) return blocked
  const books = askedBooks(req.nextUrl.searchParams)
  // All of them are in the books in use, whatever else is.
  if (books.year === null) return NextResponse.json(await listClients())
  const [clients, projects, txns] = await Promise.all([listClients(), listProjects(), listTransactions()])
  return NextResponse.json(inBooks({ clients, projects, txns }, books).clients)
}

export async function POST(req: NextRequest) {
  const blocked = await requireFinance()
  if (blocked) return blocked
  const parsed = ClientSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid data', details: parsed.error.flatten() }, { status: 400 })
  }
  const client = await createClient(parsed.data)
  return NextResponse.json(client, { status: 201 })
}
