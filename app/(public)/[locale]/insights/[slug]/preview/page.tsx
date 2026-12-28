import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { ArticleView } from '@/components/insights/ArticleView'
import { getPostBySlug, getPublishedPosts } from '@/lib/posts'
import { getPublishedProjects } from '@/lib/portfolio'
import { postLocales } from '@/lib/postText'
import { siteLocale } from '@/lib/locale'
import { getAdminSession } from '@/lib/auth'
import { notFoundMetadata } from '@/lib/seo'

interface Props {
  params: { locale: string; slug: string }
}

// Read for each request, straight from the store: it depends on who asks.
export const dynamic = 'force-dynamic'

/** Never for search engines, and nothing about the draft in the page's head. */
export const metadata: Metadata = notFoundMetadata

/** An article as it is stored right now, draft or not, for a signed-in admin. A 404 for everyone else. */
export default async function InsightPreviewPage({ params: { locale, slug } }: Props) {
  if (!(await getAdminSession())) notFound()
  setRequestLocale(locale)

  const [post, posts, projects] = await Promise.all([getPostBySlug(slug), getPublishedPosts(), getPublishedProjects()])
  if (!post || !postLocales(post).includes(siteLocale(locale))) notFound()
  return <ArticleView post={post} posts={posts} projects={projects} locale={locale} />
}
