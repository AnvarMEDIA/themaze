import { renderOg, OG_SIZE, OG_CONTENT_TYPE } from '@/lib/og'
import { pick } from '@/lib/locale'

export const runtime     = 'nodejs'
export const alt         = 'About MAZE Studio'
export const contentType = OG_CONTENT_TYPE
export const size        = OG_SIZE

export default async function Image({ params }: { params: { locale: string } }) {
  return renderOg({
    eyebrow:  pick(params.locale, { en: 'About', ru: 'О студии', uz: 'Studiya haqida' }),
    title:    pick(params.locale, { en: 'A small studio with big ambitions.', ru: 'Небольшая студия с большими амбициями.', uz: 'Katta maqsadli kichik studiya.' }),
    subtitle: pick(params.locale, { en: 'The MAZE Studio team', ru: 'Команда MAZE Studio', uz: 'MAZE Studio jamoasi' }),
    footer:   'ABOUT · MAZE.UZ',
  })
}
