import { renderOg, OG_SIZE, OG_CONTENT_TYPE } from '@/lib/og'
import { pick } from '@/lib/locale'

export const runtime     = 'nodejs'
export const alt         = 'MAZE Studio — Insights'
export const contentType = OG_CONTENT_TYPE
export const size        = OG_SIZE

export default async function Image({ params }: { params: { locale: string } }) {
  return renderOg({
    eyebrow:  pick(params.locale, { en: 'Insights', ru: 'Статьи', uz: 'Maqolalar' }),
    title:    pick(params.locale, { en: 'Branding, explained.', ru: 'Просто о брендинге.', uz: 'Brending haqida sodda.' }),
    subtitle: pick(params.locale, { en: 'Questions clients ask', ru: 'Вопросы, которые задают клиенты', uz: 'Mijozlar beradigan savollar' }),
    footer:   pick(params.locale, { en: 'INSIGHTS · MAZE.UZ', ru: 'СТАТЬИ · MAZE.UZ', uz: 'MAQOLALAR · MAZE.UZ' }),
  })
}
