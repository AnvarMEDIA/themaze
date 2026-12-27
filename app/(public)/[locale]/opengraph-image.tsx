import { renderOg, OG_SIZE, OG_CONTENT_TYPE } from '@/lib/og'
import { pick } from '@/lib/locale'

export const runtime     = 'nodejs'
export const alt         = 'MAZE Studio — branding agency in Tashkent'
export const contentType = OG_CONTENT_TYPE
export const size        = OG_SIZE

export default async function Image({ params }: { params: { locale: string } }) {
  return renderOg({
    eyebrow:  pick(params.locale, { en: 'Since 2019', ru: 'С 2019 года', uz: '2019-yildan beri' }),
    title:    pick(params.locale, { en: 'We build bold brands.', ru: 'Мы создаём смелые бренды.', uz: 'Dadil brendlar yaratamiz.' }),
    subtitle: pick(params.locale, { en: 'Branding agency in Tashkent', ru: 'Брендинговое агентство в Ташкенте', uz: 'Toshkentdagi brending agentligi' }),
    footer:   'MAZE.UZ',
  })
}
