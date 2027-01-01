import { NextRequest, NextResponse } from 'next/server'
import { getAdminSession } from '@/lib/auth'
import { getTeam, saveTeam } from '@/lib/team'
import { revalidatePath } from 'next/cache'
import { adminText } from '@/lib/admin/lang.server'

export const dynamic = 'force-dynamic'

export async function GET() {
  const team = await getTeam()
  return NextResponse.json(team)
}

export async function PUT(req: NextRequest) {
  const authed = await getAdminSession()
  if (!authed) return NextResponse.json({ error: adminText('You have been signed out. Sign in again.', 'Сессия закончилась. Войдите заново.') }, { status: 401 })

  const { TeamSchema } = await import('@/lib/validation')
  const parsed = TeamSchema.safeParse(await req.json())
  if (!parsed.success) {
    return NextResponse.json({ error: adminText('Some fields are filled in wrong', 'Некоторые поля заполнены неверно'), details: parsed.error.flatten() }, { status: 400 })
  }

  await saveTeam(parsed.data)
  revalidatePath('/', 'layout')
  return NextResponse.json({ ok: true })
}
