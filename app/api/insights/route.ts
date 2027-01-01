import { NextRequest, NextResponse } from 'next/server'
import { getAllPosts, getPublishedPosts, createPost, slugTaken } from '@/lib/posts'
import { postLocales, publishProblem } from '@/lib/postText'
import { getAdminSession } from '@/lib/auth'
import { PostSchema } from '@/lib/validation'
import { slugify } from '@/lib/utils'
import { revalidatePath } from 'next/cache'
import { notifyIndexNow, localePair } from '@/lib/indexing'
import { adminText } from '@/lib/admin/lang.server'

export const dynamic = 'force-dynamic'

export async function GET() {
  // Drafts are admin-only; anonymous callers get published posts only.
  const authed = await getAdminSession()
  const posts  = authed ? await getAllPosts() : await getPublishedPosts()
  return NextResponse.json(posts)
}

export async function POST(req: NextRequest) {
  const authed = await getAdminSession()
  if (!authed) return NextResponse.json({ error: adminText('You have been signed out. Sign in again.', 'Сессия закончилась. Войдите заново.') }, { status: 401 })

  try {
    const parsed = PostSchema.safeParse(await req.json())
    if (!parsed.success) {
      return NextResponse.json({ error: adminText('Some fields are filled in wrong', 'Некоторые поля заполнены неверно'), details: parsed.error.flatten() }, { status: 400 })
    }
    const data = parsed.data
    const slug = data.slug || slugify(data.title)
    const problem = data.status === 'published' ? publishProblem(data) : null
    if (problem) return NextResponse.json({ error: adminText(...problem) }, { status: 400 })
    if (await slugTaken(slug)) return NextResponse.json({ error: adminText(`Another post already has the address /${slug}`, `Адрес /${slug} уже занят другой статьёй`) }, { status: 409 })
    const post = await createPost({ ...data, slug })
    revalidatePath('/', 'layout')
    if (post.status === 'published') {
      void notifyIndexNow([
        ...localePair(`insights/${post.slug}`, postLocales(post)),
        ...localePair('insights', postLocales(post)),
      ])
    }
    return NextResponse.json(post, { status: 201 })
  } catch (err) {
    console.error(err)
    return NextResponse.json({ error: adminText('The site could not do it. Try again.', 'На сайте произошла ошибка. Повторите.') }, { status: 500 })
  }
}
