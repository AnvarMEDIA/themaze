import { renderOg, OG_SIZE, OG_CONTENT_TYPE } from '@/lib/og'
import { workWithTag } from '@/lib/portfolio'
import { publishedProjects } from '@/lib/published'
import { pick } from '@/lib/locale'

export const runtime     = 'nodejs'
export const alt         = 'MAZE Studio — Tagged work'
export const contentType = OG_CONTENT_TYPE
export const size        = OG_SIZE

export default async function Image({
  params,
}: {
  params: { locale: string; slug: string }
}) {
  const { locale, slug } = params
  // The stored tag keeps its own capitalisation ("B2B", not "b2b"); the slug
  // is only the fallback for a tag that has since been removed.
  const data = await publishedProjects().then((all) => workWithTag(all, slug)).catch(() => null)
  return renderOg({
    eyebrow:  pick(locale, { en: 'Portfolio', ru: 'Портфолио', uz: 'Portfolio' }),
    title:    data?.tag ?? slug,
    subtitle: pick(locale, { en: 'Projects on this theme', ru: 'Проекты по теме', uz: 'Shu mavzudagi loyihalar' }),
    footer:   'PORTFOLIO · MAZE.UZ',
  })
}
