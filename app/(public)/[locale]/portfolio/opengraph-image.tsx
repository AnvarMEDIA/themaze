import { renderOg, OG_SIZE, OG_CONTENT_TYPE } from '@/lib/og'
import { pick } from '@/lib/locale'

export const runtime     = 'nodejs'
export const alt         = 'MAZE Studio — Portfolio'
export const contentType = OG_CONTENT_TYPE
export const size        = OG_SIZE

export default async function Image({ params }: { params: { locale: string } }) {
  return renderOg({
    eyebrow:  pick(params.locale, { en: 'Portfolio', ru: 'Портфолио', uz: 'Portfolio' }),
    title:    pick(params.locale, { en: 'Work that speaks for itself.', ru: 'Работы, которые говорят за себя.', uz: 'Oʻzi gapiradigan ishlar.' }),
    subtitle: pick(params.locale, { en: 'Identity · Packaging · Digital', ru: 'Айдентика · Упаковка · Цифра', uz: 'Firma uslubi · Qadoq · Raqamli' }),
    footer:   'PORTFOLIO · MAZE.UZ',
  })
}
