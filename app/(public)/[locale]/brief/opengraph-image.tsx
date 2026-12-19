import { renderOg, OG_SIZE, OG_CONTENT_TYPE } from '@/lib/og'
import { pick } from '@/lib/locale'

export const runtime     = 'nodejs'
export const alt         = 'MAZE Studio — Client brief'
export const contentType = OG_CONTENT_TYPE
export const size        = OG_SIZE

export default async function Image({ params }: { params: { locale: string } }) {
  return renderOg({
    eyebrow:  pick(params.locale, { en: 'Brief', ru: 'Бриф', uz: 'Brif' }),
    title:    pick(params.locale, { en: 'Start with a brief.', ru: 'Начнём с брифа.', uz: 'Brifdan boshlaymiz.' }),
    subtitle: pick(params.locale, { en: 'A proposal in 24 hours', ru: 'Предложение за 24 часа', uz: '24 soat ichida taklif' }),
    footer:   'BRIEF · MAZE.UZ',
  })
}
