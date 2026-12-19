import { renderOg, OG_SIZE, OG_CONTENT_TYPE } from '@/lib/og'
import { categoryLabel } from '@/lib/utils'
import { pick } from '@/lib/locale'

export const runtime     = 'nodejs'
export const alt         = 'MAZE Studio — Portfolio category'
export const contentType = OG_CONTENT_TYPE
export const size        = OG_SIZE

export default async function Image({
  params,
}: {
  params: { locale: string; slug: string }
}) {
  const { locale, slug } = params
  return renderOg({
    eyebrow:  pick(locale, { en: 'Portfolio', ru: 'Портфолио', uz: 'Portfolio' }),
    title:    categoryLabel(slug, locale),
    subtitle: pick(locale, { en: 'Selected case studies', ru: 'Кейсы студии', uz: 'Studiya keyslari' }),
    footer:   `${slug.toUpperCase()} · MAZE.UZ`,
  })
}
