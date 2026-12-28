import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { getProjectBySlug, getPublishedProjects } from '@/lib/portfolio'
import { ProjectView } from '@/components/portfolio/ProjectView'
import { getAdminSession } from '@/lib/auth'
import { notFoundMetadata } from '@/lib/seo'

interface Props {
  params: { locale: string; slug: string }
}

// Read for each request, straight from the store: it depends on who asks.
export const dynamic = 'force-dynamic'

/** Never for search engines, and nothing about the draft in the page's head. */
export const metadata: Metadata = notFoundMetadata

/**
 * A case as it is stored right now, draft or not, for a signed-in admin.
 * Everyone else gets a 404. The public page cannot do this: it is built once
 * for all visitors and does not know who is looking.
 */
export default async function ProjectPreviewPage({ params: { locale, slug } }: Props) {
  if (!(await getAdminSession())) notFound()
  setRequestLocale(locale)

  const [project, all] = await Promise.all([getProjectBySlug(slug), getPublishedProjects()])
  if (!project) notFound()
  return <ProjectView project={project} all={all} posts={[]} locale={locale} />
}
