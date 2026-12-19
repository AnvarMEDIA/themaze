import { renderOg, OG_SIZE, OG_CONTENT_TYPE } from '@/lib/og'
import { pick } from '@/lib/locale'

export const runtime     = 'nodejs'
export const alt         = 'MAZE — Branding & Design Studio'
export const contentType = OG_CONTENT_TYPE
export const size        = OG_SIZE

export default async function Image({ params }: { params: { locale: string } }) {
  return renderOg({
    eyebrow:  pick(params.locale, { en: 'Tashkent · since 2019', ru: 'Ташкент · с 2019', uz: 'Toshkent · 2019-yildan' }),
    title:    pick(params.locale, { en: 'We build bold brands.', ru: 'Мы создаём смелые бренды.', uz: 'Dadil brendlar yaratamiz.' }),
    subtitle: pick(params.locale, { en: 'Branding & Design Studio', ru: 'Брендинговая и дизайн студия', uz: 'Brending va dizayn studiyasi' }),
    footer:   'MAZE.UZ',
  })
}
