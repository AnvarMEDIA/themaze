import { seoSettings } from '@/lib/published'
import { robotsText } from '@/lib/robots'

// robots.txt, written out rather than through Next's MetadataRoute.Robots so
// it can carry comments: two lines pointing readers of the site's text — AI
// assistants, LLM tools — at /llms.txt and /sitemap.md. Comments are not
// crawl rules and nothing is obliged to read them.
//
// The AI companies' crawlers are named one by one (lib/aiBots): `*` covers
// them already, but some honour a named rule over the wildcard. All are let in
// unless the panel closes one (/login/seo/ai).
export const dynamic = 'force-dynamic'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.maze.uz'

export async function GET() {
  // A store that does not answer must not close the site, nor turn this file
  // into an error, which search engines read as "come back later".
  const closed = await seoSettings().then((s) => s.closedBots, () => [])
  return new Response(robotsText(SITE_URL, closed), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=86400' },
  })
}
