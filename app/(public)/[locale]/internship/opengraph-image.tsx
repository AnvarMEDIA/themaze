import { renderOg, OG_SIZE, OG_CONTENT_TYPE } from '@/lib/og'
import { pick } from '@/lib/locale'

export const runtime     = 'nodejs'
export const alt         = 'MAZE Studio — Internship'
export const contentType = OG_CONTENT_TYPE
export const size        = OG_SIZE

// The card a shared link shows in Telegram and elsewhere: what it is, for
// how long, and the honest terms, before anyone opens it.
export default async function Image({ params }: { params: { locale: string } }) {
  return renderOg({
    eyebrow:  pick(params.locale, { en: 'Internship', ru: 'Стажировка', uz: 'Amaliyot' }),
    title:    pick(params.locale, { en: 'Internship at MAZE.', ru: 'Стажировка в MAZE.', uz: 'MAZEda amaliyot.' }),
    subtitle: pick(params.locale, { en: 'Brand identity · 3 months · Tashkent', ru: 'Айдентика · 3 месяца · Ташкент', uz: 'Firma uslubi · 3 oy · Toshkent' }),
    footer:   'INTERNSHIP · MAZE.UZ',
  })
}
