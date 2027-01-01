import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { ArticleView } from '@/components/insights/ArticleView'
import { publishedPosts, publishedProjects } from '@/lib/published'
import { postLocales, postText, leadSentences } from '@/lib/postText'
import { siteLocale } from '@/lib/locale'
import { clampDescription } from '@/lib/seo'
import { pageMeta } from '@/lib/pageMeta'
import { missingPage } from '@/lib/missingPage'

interface Props {
  params: { locale: string; slug: string }
}

/** An article published after the last deployment is built on its first visit. */
export async function generateStaticParams() {
  const posts = await publishedPosts()
  return posts.flatMap((post) => postLocales(post).map((locale) => ({ locale, slug: post.slug })))
}

/** The published article, if it is written in this language. */
const articleBySlug = async (slug: string, locale: string) =>
  (await publishedPosts()).find((p) => p.slug === slug && postLocales(p).includes(siteLocale(locale)))

export async function generateMetadata({ params: { locale, slug } }: Props): Promise<Metadata> {
  const post = await articleBySlug(slug, locale)
  if (!post) return missingPage(locale)
  const { title, excerpt, body } = postText(post, locale)
  return pageMeta({
    locale,
    path: `insights/${post.slug}`,
    title,
    description: leadSentences(excerpt) || clampDescription(excerpt || body.replace(/[#*_>|`]/g, ' ')),
    type: 'article',
    available: postLocales(post),
    feed: true,
    // Real cover art beats the generated card; with no cover, omitting the
    // key lets the route's opengraph-image.tsx supply one.
    ...(post.coverImage ? { images: [post.coverImage] } : {}),
    article: {
      publishedTime: post.publishedAt,
      modifiedTime:  post.updatedAt,
      authors: [post.author],
      tags: post.tags,
    },
  })
}

/** A draft answers 404 here; the admin sees it at …/preview. */
export default async function InsightPage({ params: { locale, slug } }: Props) {
  setRequestLocale(locale)

  const post = await articleBySlug(slug, locale)
  if (!post) notFound()

  const [posts, projects] = await Promise.all([publishedPosts(), publishedProjects()])
  return <ArticleView post={post} posts={posts} projects={projects} locale={locale} />
}
