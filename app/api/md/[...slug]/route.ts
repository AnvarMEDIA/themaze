import { markdownFor, type MdDocument } from '@/lib/markdown/site'
import { StoreReadError } from '@/lib/store'

/**
 * The Markdown twins of the site's pages (lib/markdown/site). Reached through
 * the rewrite in next.config.js: /services/print.md arrives here as
 * slug ['services', 'print']. Built per request from the same sources as the
 * HTML; cached at the edge for an hour, so a new project shows within one.
 */
export const dynamic = 'force-dynamic'

export async function GET(_req: Request, { params }: { params: { slug: string[] } }) {
  // The rewrite may hand the path over as one encoded segment.
  const address = params.slug.map((s) => decodeURIComponent(s)).join('/')
  if (!/^[a-z0-9-]+(\/[a-z0-9-]+)*$/.test(address)) return notFound()

  let md: MdDocument | null
  try {
    md = await markdownFor(address)
  } catch (err) {
    // The store could not be read: say "try again", never "not found" — a
    // 404 would be cached and read as "this page does not exist".
    if (err instanceof StoreReadError) {
      console.warn(`[md] ${address}: ${err.message}`)
      return new Response('Temporarily unavailable, try again shortly.\n', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Retry-After': '60', 'Cache-Control': 'no-store' },
      })
    }
    throw err
  }
  if (!md) return notFound()

  const headers: Record<string, string> = {
    'Content-Type': 'text/markdown; charset=utf-8',
    'Cache-Control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400',
    'X-Content-Type-Options': 'nosniff',
  }
  // The HTML page is the one to index and cite; this is its plain-text twin.
  if (md.canonical) headers.Link = `<${md.canonical}>; rel="canonical"`
  return new Response(md.body, { headers })
}

function notFound() {
  return new Response('Not found. The Markdown map of the site is at /sitemap.md.\n', {
    status: 404,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=0, s-maxage=60' },
  })
}
