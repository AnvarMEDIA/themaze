import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireFinance } from '@/lib/finance/guard'
import { parseCopy, previewRestore, readFinanceCopy, restoreBooks } from '@/lib/finance/backup'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const BodySchema = z.object({
  /** One of the copies on the server, by name… */
  copy: z.string().max(200).optional(),
  /** …or the contents of a downloaded one. */
  file: z.unknown().optional(),
  /** From the preview. Without it nothing is changed: this is the preview. */
  state: z.string().max(64).optional(),
})

/**
 * Putting a copy back. Two steps on purpose: the first says what would appear,
 * change and disappear, the second does it only if the books are still the
 * ones that answer was about, and saves them first.
 */
export async function POST(req: NextRequest) {
  const blocked = await requireFinance()
  if (blocked) return blocked

  const body = BodySchema.safeParse(await req.json().catch(() => null))
  if (!body.success) return NextResponse.json({ error: 'bad_file' }, { status: 400 })
  const { copy: name, file, state } = body.data

  let raw = file
  if (name) {
    const text = await readFinanceCopy(name)
    if (text === null) return NextResponse.json({ error: 'not_found' }, { status: 404 })
    raw = JSON.parse(text)
  }
  const books = parseCopy(raw)
  if (!books) return NextResponse.json({ error: 'bad_file' }, { status: 400 })

  if (!state) return NextResponse.json(await previewRestore(books))

  const result = await restoreBooks(books, state)
  if (result.ok) return NextResponse.json(result)
  return NextResponse.json({ ...result, error: result.reason }, { status: result.reason === 'moved-on' ? 409 : 500 })
}
