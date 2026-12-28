import { publishedProjects } from '@/lib/published'
import { categoryLabel } from '@/lib/utils'
import { renderOg, OG_SIZE, OG_CONTENT_TYPE } from '@/lib/og'
import { pick } from '@/lib/locale'
import { projectText } from '@/lib/projectText'

export const runtime     = 'nodejs'
export const alt         = 'MAZE Studio project'
export const contentType = OG_CONTENT_TYPE
export const size        = OG_SIZE

interface Props {
  params: { locale: string; slug: string }
}

export default async function Image({ params }: Props) {
  const project = await publishedProjects().then((all) => all.find((p) => p.slug === params.slug)).catch(() => null)

  if (!project) {
    return renderOg({
      eyebrow: pick(params.locale, { en: 'Branding & Design', ru: 'Брендинг и дизайн', uz: 'Brending va dizayn' }),
      title:   'MAZE Studio',
      footer:  'MAZE.UZ',
    })
  }

  const title   = projectText(project, params.locale).title
  const eyebrow = project.categories?.[0]
    ? categoryLabel(project.categories[0], params.locale)
    : (pick(params.locale, { en: 'Branding & Design', ru: 'Брендинг и дизайн', uz: 'Brending va dizayn' }))

  return renderOg({
    eyebrow,
    title,
    subtitle: project.client,
    footer:   pick(params.locale, { en: 'CASE STUDY · MAZE.UZ', ru: 'ПРОЕКТ · MAZE.UZ', uz: 'KEYS · MAZE.UZ' }),
    accent:   project.accentColor,
    year:     project.showYear !== false ? project.year : undefined,
  })
}
