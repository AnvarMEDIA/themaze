import { publishedPosts } from '@/lib/published'
import { postLocales, postText } from '@/lib/postText'
import { renderOg, OG_SIZE, OG_CONTENT_TYPE } from '@/lib/og'
import { pick, siteLocale } from '@/lib/locale'

export const runtime     = 'nodejs'
export const alt         = 'MAZE Studio insight'
export const contentType = OG_CONTENT_TYPE
export const size        = OG_SIZE

interface Props {
  params: { locale: string; slug: string }
}

export default async function Image({ params }: Props) {
  // Published ones only: a draft's title is nobody's business yet.
  const post = await publishedPosts()
    .then((all) => all.find((p) => p.slug === params.slug && postLocales(p).includes(siteLocale(params.locale))))
    .catch(() => null)

  if (!post) {
    return renderOg({
      eyebrow:  pick(params.locale, { en: 'Insights', ru: 'Статьи', uz: 'Maqolalar' }),
      title:    'MAZE Studio',
      footer:   'INSIGHTS · MAZE.UZ',
    })
  }

  const { title } = postText(post, params.locale)
  return renderOg({
    eyebrow:  pick(params.locale, { en: 'Insights', ru: 'Статьи', uz: 'Maqolalar' }),
    title,
    subtitle: post.author || 'MAZE Studio',
    footer:   pick(params.locale, { en: 'INSIGHTS · MAZE.UZ', ru: 'СТАТЬИ · MAZE.UZ', uz: 'MAQOLALAR · MAZE.UZ' }),
    year:     new Date(post.publishedAt).getFullYear(),
  })
}
