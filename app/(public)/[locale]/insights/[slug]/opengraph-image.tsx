import { getPostBySlug } from '@/lib/posts'
import { renderOg, OG_SIZE, OG_CONTENT_TYPE } from '@/lib/og'
import { pick, localized } from '@/lib/locale'

export const runtime     = 'nodejs'
export const alt         = 'MAZE Studio insight'
export const contentType = OG_CONTENT_TYPE
export const size        = OG_SIZE

interface Props {
  params: { locale: string; slug: string }
}

export default async function Image({ params }: Props) {
  const post = await getPostBySlug(params.slug)

  if (!post) {
    return renderOg({
      eyebrow:  pick(params.locale, { en: 'Insights', ru: 'Инсайты', uz: 'Maqolalar' }),
      title:    'MAZE Studio',
      footer:   'INSIGHTS · MAZE.UZ',
    })
  }

  const title = localized(params.locale, post.title, post.titleRu, post.titleUz)
  return renderOg({
    eyebrow:  pick(params.locale, { en: 'Insights', ru: 'Инсайты', uz: 'Maqolalar' }),
    title,
    subtitle: post.author || 'MAZE Studio',
    footer:   pick(params.locale, { en: 'INSIGHTS · MAZE.UZ', ru: 'ИНСАЙТЫ · MAZE.UZ', uz: 'MAQOLALAR · MAZE.UZ' }),
    year:     new Date(post.publishedAt).getFullYear(),
  })
}
