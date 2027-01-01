import { NextRequest, NextResponse } from 'next/server'
import { getAllProjects, getPublishedProjects, createProject } from '@/lib/portfolio'
import { getAdminSession }              from '@/lib/auth'
import { slugify }                      from '@/lib/utils'
import { revalidatePath }               from 'next/cache'
import { ProjectSchema }                from '@/lib/validation'
import { notifyIndexNow, localePair }   from '@/lib/indexing'
import { adminText } from '@/lib/admin/lang.server'

export const dynamic = 'force-dynamic'

export async function GET() {
  // Drafts are admin-only; anonymous callers get published projects only.
  const authed   = await getAdminSession()
  const projects = authed ? await getAllProjects() : await getPublishedProjects()
  return NextResponse.json(projects)
}

export async function POST(req: NextRequest) {
  const authed = await getAdminSession()
  if (!authed) {
    return NextResponse.json({ error: adminText('You have been signed out. Sign in again.', 'Сессия закончилась. Войдите заново.') }, { status: 401 })
  }

  try {
    const parsed = ProjectSchema.safeParse(await req.json())
    if (!parsed.success) {
      return NextResponse.json({ error: adminText('Some fields are filled in wrong', 'Некоторые поля заполнены неверно'), details: parsed.error.flatten() }, { status: 400 })
    }

    const data    = parsed.data
    const project = await createProject({
      ...data,
      slug: data.slug ?? slugify(data.title),
      year: data.year ?? new Date().getFullYear(),
    })

    revalidatePath('/', 'layout')
    // Fire-and-forget IndexNow ping — never blocks the response.
    if (project.status !== 'draft') {
      void notifyIndexNow([
        ...localePair(`portfolio/${project.slug}`),
        ...localePair('portfolio'),
      ])
    }
    return NextResponse.json(project, { status: 201 })
  } catch (err) {
    console.error(err)
    return NextResponse.json({ error: adminText('The site could not do it. Try again.', 'На сайте произошла ошибка. Повторите.') }, { status: 500 })
  }
}
