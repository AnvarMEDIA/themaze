import { NextRequest, NextResponse } from 'next/server'
import { updatePost, deletePost, softDeletePost, restorePost, getPostById, slugTaken, type Post } from '@/lib/posts'
import { postLocales, publishProblem } from '@/lib/postText'
import { getAdminSession } from '@/lib/auth'
import { PostUpdateSchema } from '@/lib/validation'
import { parsePatch } from '@/lib/parsePatch'
import { revalidatePath } from 'next/cache'
import { notifyIndexNow, localePair } from '@/lib/indexing'
import { adminText } from '@/lib/admin/lang.server'

export const dynamic = 'force-dynamic'

/**
 * Tells the search engines about an article that is on the site, or has just
 * left it. A draft's address answers 404 and always has: it is not announced.
 */
function announce(...versions: Array<Post | null>) {
  const urls = versions.flatMap((p) => (p?.status === 'published'
    ? [...localePair(`insights/${p.slug}`, postLocales(p)), ...localePair('insights', postLocales(p))]
    : []))
  if (urls.length) void notifyIndexNow(Array.from(new Set(urls)))
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const authed = await getAdminSession()
  if (!authed) return NextResponse.json({ error: adminText('You have been signed out. Sign in again.', 'Сессия закончилась. Войдите заново.') }, { status: 401 })

  try {
    const parsed = parsePatch(PostUpdateSchema, await req.json())
    if (!parsed.success) {
      return NextResponse.json({ error: adminText('Some fields are filled in wrong', 'Некоторые поля заполнены неверно'), details: parsed.error.flatten() }, { status: 400 })
    }
    const before = await getPostById(params.id)
    if (!before) return NextResponse.json({ error: adminText('It is not there any more', 'Запись не найдена') }, { status: 404 })

    const input = parsed.data
    const after = { ...before, ...input }
    const problem = after.status === 'published' ? publishProblem(after) : null
    if (problem) return NextResponse.json({ error: adminText(...problem) }, { status: 400 })
    if (after.slug !== before.slug && await slugTaken(after.slug, before.id)) {
      return NextResponse.json({ error: adminText(`Another post already has the address /${after.slug}`, `Адрес /${after.slug} уже занят другой статьёй`) }, { status: 409 })
    }
    // Published today, whenever the draft was begun, unless a date was chosen.
    // The form sends the date it was given, to the minute.
    const sameDate = !input.publishedAt || input.publishedAt.slice(0, 16) === before.publishedAt.slice(0, 16)
    if (before.status === 'draft' && after.status === 'published' && sameDate) {
      input.publishedAt = new Date().toISOString()
    }

    const post = await updatePost(params.id, input)
    if (!post) return NextResponse.json({ error: adminText('It is not there any more', 'Запись не найдена') }, { status: 404 })
    revalidatePath('/', 'layout')
    announce(before, post)
    return NextResponse.json(post)
  } catch (err) {
    console.error(err)
    return NextResponse.json({ error: adminText('The site could not do it. Try again.', 'На сайте произошла ошибка. Повторите.') }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const authed = await getAdminSession()
  if (!authed) return NextResponse.json({ error: adminText('You have been signed out. Sign in again.', 'Сессия закончилась. Войдите заново.') }, { status: 401 })

  const hard = new URL(req.url).searchParams.get('hard') === '1'
  const previous = await getPostById(params.id)
  if (hard) {
    const removed = await deletePost(params.id)
    if (!removed) return NextResponse.json({ error: adminText('It is not there any more', 'Запись не найдена') }, { status: 404 })
    revalidatePath('/', 'layout')
    announce(previous)
    return NextResponse.json({ ok: true, hard: true })
  }

  const post = await softDeletePost(params.id)
  if (!post) return NextResponse.json({ error: adminText('It is not there any more', 'Запись не найдена') }, { status: 404 })
  revalidatePath('/', 'layout')
  announce(post)
  return NextResponse.json({ ok: true, deletedAt: post.deletedAt })
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const authed = await getAdminSession()
  if (!authed) return NextResponse.json({ error: adminText('You have been signed out. Sign in again.', 'Сессия закончилась. Войдите заново.') }, { status: 401 })

  const action = new URL(req.url).searchParams.get('action')
  if (action !== 'restore') {
    return NextResponse.json({ error: adminText('There is no such action', 'Такого действия нет') }, { status: 400 })
  }
  const post = await restorePost(params.id)
  if (!post) return NextResponse.json({ error: adminText('It is not there any more', 'Запись не найдена') }, { status: 404 })
  revalidatePath('/', 'layout')
  announce(post)
  return NextResponse.json(post)
}
