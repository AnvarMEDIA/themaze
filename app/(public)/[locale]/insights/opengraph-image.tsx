import { renderOg, OG_SIZE, OG_CONTENT_TYPE } from '@/lib/og'
import { pick } from '@/lib/locale'

export const runtime     = 'nodejs'
export const alt         = 'MAZE Studio — Insights'
export const contentType = OG_CONTENT_TYPE
export const size        = OG_SIZE

export default async function Image({ params }: { params: { locale: string } }) {
  return renderOg({
    eyebrow:  pick(params.locale, { en: 'Insights', ru: 'Инсайты', uz: 'Maqolalar' }),
    title:    pick(params.locale, { en: 'Notes from the studio.', ru: 'Заметки из студии.', uz: 'Studiyadan qaydlar.' }),
    subtitle: pick(params.locale, { en: 'On brand, design, craft', ru: 'О бренде, дизайне и ремесле', uz: 'Brend, dizayn va hunar haqida' }),
    footer:   'INSIGHTS · MAZE.UZ',
  })
}
