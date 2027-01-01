import { NextRequest, NextResponse } from 'next/server'
import { getAdminSession } from '@/lib/auth'
import { InternApplicationPatchSchema } from '@/lib/validation'
import { deleteApplication, updateApplication } from '@/lib/internshipStore'
import { adminText } from '@/lib/admin/lang.server'

export const dynamic = 'force-dynamic'

interface Ctx {
  params: { id: string }
}

/** Move a candidate to another status, or change the studio's note on them. */
export async function PATCH(req: NextRequest, { params }: Ctx) {
  if (!(await getAdminSession())) {
    return NextResponse.json({ error: adminText('You have been signed out. Sign in again.', 'Сессия закончилась. Войдите заново.') }, { status: 401 })
  }
  const parsed = InternApplicationPatchSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: adminText('Some fields are filled in wrong', 'Некоторые поля заполнены неверно') }, { status: 400 })
  }
  try {
    const updated = await updateApplication(params.id, parsed.data)
    if (!updated) return NextResponse.json({ error: adminText('It is not there any more', 'Запись не найдена') }, { status: 404 })
    return NextResponse.json(updated)
  } catch (err) {
    console.error('[internship PATCH]', err)
    return NextResponse.json({ error: adminText('Could not save', 'Не удалось сохранить') }, { status: 500 })
  }
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  if (!(await getAdminSession())) {
    return NextResponse.json({ error: adminText('You have been signed out. Sign in again.', 'Сессия закончилась. Войдите заново.') }, { status: 401 })
  }
  try {
    await deleteApplication(params.id)
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[internship DELETE]', err)
    return NextResponse.json({ error: adminText('Could not delete', 'Не удалось удалить') }, { status: 500 })
  }
}
