import { NextRequest, NextResponse } from 'next/server'
import { reorderProjects } from '@/lib/portfolio'
import { getAdminSession } from '@/lib/auth'
import { revalidatePath } from 'next/cache'
import { ProjectReorderSchema } from '@/lib/validation'
import { adminText } from '@/lib/admin/lang.server'

export const dynamic = 'force-dynamic'

export async function PATCH(req: NextRequest) {
  const authed = await getAdminSession()
  if (!authed) return NextResponse.json({ error: adminText('You have been signed out. Sign in again.', 'Сессия закончилась. Войдите заново.') }, { status: 401 })

  try {
    const parsed = ProjectReorderSchema.safeParse(await req.json())
    if (!parsed.success) {
      return NextResponse.json({ error: adminText('Some fields are filled in wrong', 'Некоторые поля заполнены неверно'), details: parsed.error.flatten() }, { status: 400 })
    }

    await reorderProjects(parsed.data.ids)
    revalidatePath('/', 'layout')
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('Reorder error:', err)
    return NextResponse.json({ error: adminText('Could not save the order', 'Не удалось сохранить порядок') }, { status: 500 })
  }
}
