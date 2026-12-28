import { renderOg, OG_SIZE, OG_CONTENT_TYPE } from '@/lib/og'
import { workForClient } from '@/lib/portfolio'
import { publishedProjects } from '@/lib/published'
import { pick } from '@/lib/locale'

export const runtime     = 'nodejs'
export const alt         = 'MAZE Studio — Client work'
export const contentType = OG_CONTENT_TYPE
export const size        = OG_SIZE

export default async function Image({
  params,
}: {
  params: { locale: string; slug: string }
}) {
  const { locale, slug } = params
  const data = await publishedProjects().then((all) => workForClient(all, slug)).catch(() => null)
  const name = data?.clientName ?? slug
  return renderOg({
    eyebrow:  pick(locale, { en: 'Client', ru: 'Клиент', uz: 'Mijoz' }),
    title:    name,
    subtitle: pick(locale, { en: 'Work by MAZE Studio', ru: 'Работы MAZE Studio', uz: 'MAZE Studio ishlari' }),
    footer:   'PORTFOLIO · MAZE.UZ',
  })
}
