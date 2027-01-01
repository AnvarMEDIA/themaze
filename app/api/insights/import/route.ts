import { NextRequest, NextResponse } from 'next/server'
import { importDrafts } from '@/lib/posts'
import { postLocales, postName } from '@/lib/postText'
import { getAdminSession } from '@/lib/auth'
import { PostImportSchema } from '@/lib/validation'
import { adminText } from '@/lib/admin/lang.server'

export const dynamic = 'force-dynamic'

/**
 * Drafts written elsewhere, brought in from one JSON file.
 *
 * With ?dry=1 it only says what would be added, which is how the admin asks
 * before writing. They come in as drafts whatever the file says, and an
 * address already in use is skipped, so nothing on the site changes; each can
 * be deleted from the list, with an undo.
 */
export async function POST(req: NextRequest) {
  if (!(await getAdminSession())) return NextResponse.json({ error: adminText('You have been signed out. Sign in again.', 'Сессия закончилась. Войдите заново.') }, { status: 401 })

  const parsed = PostImportSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: adminText('This file is not a list of posts', 'В этом файле нет списка статей'), details: parsed.error.flatten() }, { status: 400 })
  }
  try {
    const dry    = req.nextUrl.searchParams.get('dry') === '1'
    const report = await importDrafts(parsed.data, dry)
    return NextResponse.json({
      dry,
      posts: report.map(({ slug, added }, i) => ({
        slug, added, name: postName(parsed.data[i]), languages: postLocales(parsed.data[i]),
      })),
    })
  } catch (err) {
    console.error('[insights import]', err)
    return NextResponse.json({ error: adminText('The site could not do it. Try again.', 'На сайте произошла ошибка. Повторите.') }, { status: 500 })
  }
}
