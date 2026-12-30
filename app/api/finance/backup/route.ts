import { NextRequest, NextResponse } from 'next/server'
import { requireFinance } from '@/lib/finance/guard'
import { currentCopy, readFinanceCopy } from '@/lib/finance/backup'

export const dynamic = 'force-dynamic'

/**
 * The whole of Finance and MFC as one JSON file, so the books are never
 * hostage to this deployment: as they are now, or with `?copy=<name>` one of
 * the copies kept on the server. No passwords in either (see lib/finance/backup).
 */
export async function GET(req: NextRequest) {
  const blocked = await requireFinance()
  if (blocked) return blocked

  const name = req.nextUrl.searchParams.get('copy')
  const body = name ? await readFinanceCopy(name) : await currentCopy()
  if (body === null) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const stamp = name ? name.slice(0, 10) : new Date().toISOString().slice(0, 10)
  return new NextResponse(body, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="maze-finance-backup-${stamp}.json"`,
      'Cache-Control': 'no-store',
    },
  })
}
