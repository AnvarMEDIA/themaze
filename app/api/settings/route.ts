import { NextRequest, NextResponse } from 'next/server'
import { getSettings, saveSettings } from '@/lib/settings'
import { revalidatePath } from 'next/cache'
import { getAdminSession } from '@/lib/auth'
import { SettingsSchema } from '@/lib/validation'
import { adminText } from '@/lib/admin/lang.server'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const settings = await getSettings()
    return NextResponse.json(settings)
  } catch {
    return NextResponse.json({ error: 'Failed to load settings' }, { status: 500 })
  }
}

export async function PUT(req: NextRequest) {
  const authed = await getAdminSession()
  if (!authed) return NextResponse.json({ error: adminText('You have been signed out. Sign in again.', 'Сессия закончилась. Войдите заново.') }, { status: 401 })

  try {
    const parsed = SettingsSchema.safeParse(await req.json())
    if (!parsed.success) {
      return NextResponse.json({ error: adminText('Some fields are filled in wrong', 'Некоторые поля заполнены неверно'), details: parsed.error.flatten() }, { status: 400 })
    }
    await saveSettings(parsed.data)
    revalidatePath('/', 'layout')
    revalidatePath('/api/favicon')
    return NextResponse.json(parsed.data)
  } catch {
    return NextResponse.json({ error: adminText('Could not save the settings', 'Не удалось сохранить настройки') }, { status: 500 })
  }
}
