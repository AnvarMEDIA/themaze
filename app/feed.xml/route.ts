import { getPublishedPosts } from '@/lib/posts'
import { SITE_URL, defaultLocale, localeHref } from '@/lib/seo'
import { postLocales, postText } from '@/lib/postText'

// The post store is treated as dynamic everywhere else in the app; match
// that and let the CDN cache the rendered feed via Cache-Control instead.
export const dynamic = 'force-dynamic'

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/**
 * RSS 2.0 feed of the articles: one item each, in English where there is an
 * English text and in the first language it has where there is not. Linked
 * from the head of the articles' pages; without articles there is no feed.
 */
export async function GET() {
  const posts = (await getPublishedPosts()).filter((p) => postLocales(p).length > 0)
  if (!posts.length) return new Response('Not found', { status: 404 })

  const feedUrl  = `${SITE_URL}/feed.xml`
  const indexUrl = localeHref(defaultLocale(postLocales(posts[0])), 'insights')

  const lastBuild = new Date(
    Math.max(...posts.map((p) => new Date(p.updatedAt || p.publishedAt).getTime())),
  ).toUTCString()

  const items = posts
    .map((post) => {
      const locale = defaultLocale(postLocales(post))
      const { title, excerpt } = postText(post, locale)
      const url = localeHref(locale, `insights/${post.slug}`)
      const categories = post.tags
        .map((tag) => `      <category>${escapeXml(tag)}</category>`)
        .join('\n')
      return `    <item>
      <title>${escapeXml(title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <pubDate>${new Date(post.publishedAt).toUTCString()}</pubDate>
${post.author ? `      <dc:creator>${escapeXml(post.author)}</dc:creator>\n` : ''}${categories ? categories + '\n' : ''}      <description>${escapeXml(excerpt)}</description>
    </item>`
    })
    .join('\n')

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>MAZE Studio — Insights</title>
    <link>${indexUrl}</link>
    <description>Branding and design, explained by MAZE Studio — Tashkent, Uzbekistan.</description>
    <lastBuildDate>${lastBuild}</lastBuildDate>
    <atom:link href="${feedUrl}" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>`

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
    },
  })
}
