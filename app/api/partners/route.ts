import { NextRequest, NextResponse } from 'next/server'
import { getPartners, createPartner } from '@/lib/partners'
import { getAdminSession } from '@/lib/auth'
import { PartnerSchema } from '@/lib/validation'
import { revalidatePath } from 'next/cache'
import { adminText } from '@/lib/admin/lang.server'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const partners = await getPartners()
    return NextResponse.json(partners)
  } catch {
    return NextResponse.json({ error: 'Failed to load partners' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  const authed = await getAdminSession()
  if (!authed) return NextResponse.json({ error: adminText('You have been signed out. Sign in again.', 'Сессия закончилась. Войдите заново.') }, { status: 401 })

  try {
    const parsed = PartnerSchema.safeParse(await req.json())
    if (!parsed.success) {
      return NextResponse.json({ error: adminText('Some fields are filled in wrong', 'Некоторые поля заполнены неверно'), details: parsed.error.flatten() }, { status: 400 })
    }
    const partner = await createPartner(parsed.data)
    revalidatePath('/', 'layout')
    return NextResponse.json(partner, { status: 201 })
  } catch (err) {
    console.error('[partners POST]', err)
    return NextResponse.json({ error: adminText('Could not add the partner', 'Не удалось добавить партнёра') }, { status: 500 })
  }
}
