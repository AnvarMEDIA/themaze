import { renderOg, OG_SIZE, OG_CONTENT_TYPE } from '@/lib/og'
import { pick } from '@/lib/locale'

export const runtime     = 'nodejs'
export const alt         = 'MAZE Studio — Contact'
export const contentType = OG_CONTENT_TYPE
export const size        = OG_SIZE

export default async function Image({ params }: { params: { locale: string } }) {
  return renderOg({
    eyebrow:  pick(params.locale, { en: 'Contact', ru: 'Контакты', uz: 'Aloqa' }),
    title:    pick(params.locale, { en: 'Tell us about the project.', ru: 'Расскажите о проекте.', uz: 'Loyiha haqida yozing.' }),
    subtitle: pick(params.locale, { en: 'We reply within 24 hours', ru: 'Отвечаем в течение 24 часов', uz: '24 soat ichida javob beramiz' }),
    footer:   'HELLO@MAZE.UZ · TASHKENT',
  })
}
