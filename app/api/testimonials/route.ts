import { NextRequest, NextResponse } from 'next/server'
import { getTestimonials, saveTestimonials } from '@/lib/testimonials'
import { getAdminSession } from '@/lib/auth'
import { TestimonialsSchema } from '@/lib/validation'
import { revalidatePath } from 'next/cache'
import { adminText } from '@/lib/admin/lang.server'

export const dynamic = 'force-dynamic'

export async function GET() {
  const testimonials = await getTestimonials()
  return NextResponse.json(testimonials)
}

export async function PUT(req: NextRequest) {
  const authed = await getAdminSession()
  if (!authed) return NextResponse.json({ error: adminText('You have been signed out. Sign in again.', 'Сессия закончилась. Войдите заново.') }, { status: 401 })

  const parsed = TestimonialsSchema.safeParse(await req.json())
  if (!parsed.success) {
    return NextResponse.json({ error: adminText('Some fields are filled in wrong', 'Некоторые поля заполнены неверно'), details: parsed.error.flatten() }, { status: 400 })
  }

  await saveTestimonials(parsed.data)
  revalidatePath('/', 'layout')
  return NextResponse.json({ ok: true })
}
