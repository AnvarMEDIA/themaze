import { renderOg, OG_SIZE, OG_CONTENT_TYPE } from '@/lib/og'
import { pick } from '@/lib/locale'

export const runtime     = 'nodejs'
export const alt         = 'MAZE Studio — Services'
export const contentType = OG_CONTENT_TYPE
export const size        = OG_SIZE

export default async function Image({ params }: { params: { locale: string } }) {
  return renderOg({
    eyebrow:  pick(params.locale, { en: 'Services', ru: 'Услуги', uz: 'Xizmatlar' }),
    title:    pick(params.locale, { en: 'Brand, identity, packaging, digital.', ru: 'Брендинг, айдентика, упаковка, цифра.', uz: 'Brend, qadoq va raqamli dizayn.' }),
    subtitle: 'MAZE Studio',
    footer:   pick(params.locale, { en: 'SERVICES · MAZE.UZ', ru: 'УСЛУГИ · MAZE.UZ', uz: 'XIZMATLAR · MAZE.UZ' }),
  })
}
