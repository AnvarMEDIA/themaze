import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { routing } from '@/i18n/routing'
import { publishedPosts, publishedProjects } from '@/lib/published'
import { INSIGHTS_ENABLED } from '@/lib/features'
import { ProjectView } from '@/components/portfolio/ProjectView'
import { pageMeta, notFoundMetadata } from '@/lib/seo'
import { projectMetaTitle, projectMetaDescription } from '@/lib/projectMeta'

interface Props {
  params: { locale: string; slug: string }
}

/** A case published after the last deployment is built on its first visit. */
export async function generateStaticParams() {
  const projects = await publishedProjects()
  return routing.locales.flatMap((locale) =>
    projects.map((project) => ({ locale, slug: project.slug }))
  )
}

const caseBySlug = async (slug: string) => (await publishedProjects()).find((p) => p.slug === slug)

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const project = await caseBySlug(params.slug)
  if (!project) return notFoundMetadata
  // Admin overrides (metaTitle / metaDescription) win; otherwise we
  // generate "{title} — {category} for {client}" plus shortDescription.
  // OG / Twitter image is auto-generated via opengraph-image.tsx.
  const title = projectMetaTitle(project, params.locale)
  const desc  = projectMetaDescription(project, params.locale)
  return pageMeta({
    locale: params.locale,
    path: `portfolio/${project.slug}`,
    title,
    description: desc,
    type: 'article',
    article: {
      publishedTime: project.createdAt,
      modifiedTime:  project.updatedAt,
      tags: [...(project.categories ?? []), ...(project.tags ?? [])],
    },
  })
}

/** A draft answers 404 here; the admin sees it at …/preview. */
export default async function ProjectPage({ params: { locale, slug } }: Props) {
  setRequestLocale(locale)

  const project = await caseBySlug(slug)
  if (!project) notFound()

  const [all, posts] = await Promise.all([
    publishedProjects(),
    INSIGHTS_ENABLED ? publishedPosts() : Promise.resolve([]),
  ])
  return <ProjectView project={project} all={all} posts={posts} locale={locale} />
}
