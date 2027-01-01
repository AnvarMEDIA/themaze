import { NextRequest, NextResponse } from 'next/server'
import { getProjectById, updateProject, deleteProject, softDeleteProject, restoreProject } from '@/lib/portfolio'
import { getAdminSession } from '@/lib/auth'
import { revalidatePath } from 'next/cache'
import { ProjectUpdateSchema } from '@/lib/validation'
import { parsePatch } from '@/lib/parsePatch'
import { notifyIndexNow, localePair } from '@/lib/indexing'
import { adminText } from '@/lib/admin/lang.server'

export const dynamic = 'force-dynamic'

interface Ctx {
  params: { id: string }
}

export async function GET(_req: NextRequest, { params }: Ctx) {
  const project = await getProjectById(params.id)
  if (!project) return NextResponse.json({ error: adminText('It is not there any more', 'Запись не найдена') }, { status: 404 })
  // Don't expose drafts to anonymous callers — they'd otherwise be
  // readable by id even though the public site hides them.
  if (project.status === 'draft' && !(await getAdminSession())) {
    return NextResponse.json({ error: adminText('It is not there any more', 'Запись не найдена') }, { status: 404 })
  }
  return NextResponse.json(project)
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const authed = await getAdminSession()
  if (!authed) return NextResponse.json({ error: adminText('You have been signed out. Sign in again.', 'Сессия закончилась. Войдите заново.') }, { status: 401 })

  try {
    const parsed = parsePatch(ProjectUpdateSchema, await req.json())
    if (!parsed.success) {
      return NextResponse.json({ error: adminText('Some fields are filled in wrong', 'Некоторые поля заполнены неверно'), details: parsed.error.flatten() }, { status: 400 })
    }
    const project = await updateProject(params.id, parsed.data)
    if (!project) return NextResponse.json({ error: adminText('It is not there any more', 'Запись не найдена') }, { status: 404 })
    revalidatePath('/', 'layout')
    void notifyIndexNow(localePair(`portfolio/${project.slug}`))
    return NextResponse.json(project)
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error'
    console.error('[portfolio PATCH]', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
  const authed = await getAdminSession()
  if (!authed) return NextResponse.json({ error: adminText('You have been signed out. Sign in again.', 'Сессия закончилась. Войдите заново.') }, { status: 401 })

  const hard = new URL(req.url).searchParams.get('hard') === '1'
  const previous = await getProjectById(params.id)
  if (hard) {
    const ok = await deleteProject(params.id)
    if (!ok) return NextResponse.json({ error: adminText('It is not there any more', 'Запись не найдена') }, { status: 404 })
    revalidatePath('/', 'layout')
    if (previous) void notifyIndexNow(localePair(`portfolio/${previous.slug}`))
    return NextResponse.json({ ok: true, hard: true })
  }

  const project = await softDeleteProject(params.id)
  if (!project) return NextResponse.json({ error: adminText('It is not there any more', 'Запись не найдена') }, { status: 404 })
  revalidatePath('/', 'layout')
  void notifyIndexNow(localePair(`portfolio/${project.slug}`))
  return NextResponse.json({ ok: true, deletedAt: project.deletedAt })
}

export async function POST(req: NextRequest, { params }: Ctx) {
  const authed = await getAdminSession()
  if (!authed) return NextResponse.json({ error: adminText('You have been signed out. Sign in again.', 'Сессия закончилась. Войдите заново.') }, { status: 401 })

  const action = new URL(req.url).searchParams.get('action')
  if (action !== 'restore') {
    return NextResponse.json({ error: adminText('There is no such action', 'Такого действия нет') }, { status: 400 })
  }
  const project = await restoreProject(params.id)
  if (!project) return NextResponse.json({ error: adminText('It is not there any more', 'Запись не найдена') }, { status: 404 })
  revalidatePath('/', 'layout')
  void notifyIndexNow(localePair(`portfolio/${project.slug}`))
  return NextResponse.json(project)
}
