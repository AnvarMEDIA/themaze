import { SITE_URL } from '@/lib/seo'
import { CHECKED_FILES, closedIn, factsOf, noPage, pathOf, sitemapPaths, type CheckResult, type DeadLink, type FileFacts, type PageFacts } from '@/lib/seoCheck'

/** The reading part of the check (lib/seoCheck): runs in the browser of whoever pressed the button. */

const AT_ONCE = 6

/** `work` over every item, a few at a time. */
async function each<T>(items: readonly T[], work: (item: T) => Promise<void>, stop: AbortSignal): Promise<void> {
  const left = [...items]
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    for (let item = left.shift(); item !== undefined; item = left.shift()) {
      if (stop.aborted) throw new DOMException('Stopped', 'AbortError')
      await work(item)
    }
  }))
}

/** One request; a broken connection gets a second chance. */
async function get(path: string, stop: AbortSignal, method: 'GET' | 'HEAD' = 'GET'): Promise<Response | null> {
  for (let i = 0; i < 2; i++) {
    try { return await fetch(path, { method, cache: 'no-store', signal: stop }) } catch (err) { if (stop.aborted) throw err }
  }
  return null
}

/** What a file must begin with or hold, so that an error page is not taken for it. */
const RIGHT: Record<(typeof CHECKED_FILES)[number], RegExp> = {
  '/robots.txt': /^User-Agent:/im, '/sitemap.xml': /<urlset[^]*<loc>/, '/llms.txt': /^# /, '/llms-full.txt': /^# /, '/sitemap.md': /^# /m,
}

/** What a page says, as plain text: its <main>, without forms, pictures and menus. */
export async function readPage(path: string, stop: AbortSignal): Promise<string> {
  const res = await get(path, stop)
  if (!res?.ok) return ''
  const main = new DOMParser().parseFromString(await res.text(), 'text/html').querySelector('main')
  if (!main) return ''
  main.querySelectorAll('script,style,noscript,template,form,svg,nav,[aria-hidden="true"]').forEach((e) => e.remove())
  // Two blocks side by side are two sentences, not one long word.
  main.querySelectorAll('h1,h2,h3,h4,p,li,dt,dd,div,summary,a,button').forEach((e) => e.append('\n'))
  return (main.textContent ?? '').replace(/[^\S\n]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim()
}

export async function scan(onStep: (done: number, of: number) => void, stop: AbortSignal): Promise<CheckResult> {
  const texts: Partial<Record<string, string>> = {}
  const files: FileFacts[] = await Promise.all(CHECKED_FILES.map(async (path) => {
    const res = await get(path, stop)
    const text = res?.ok ? await res.text() : ''
    texts[path] = text
    return { path, status: res?.status ?? 0, size: new Blob([text]).size, ok: RIGHT[path].test(text) }
  }))

  const paths = sitemapPaths(texts['/sitemap.xml'] ?? '')
  const pages = new Map<string, PageFacts>()
  const linked = new Map<string, string[]>()
  const reader = new DOMParser()
  onStep(0, paths.length)
  await each(paths, async (path) => {
    const res = await get(path, stop)
    if (!res?.ok) pages.set(path, noPage(path, res?.status ?? 0))
    else {
      // What the robot asked for is compared with where it ended up.
      const { facts, links } = factsOf(path, res.status, res.redirected && pathOf(res.url) !== path, reader.parseFromString(await res.text(), 'text/html'))
      // A preview of the site is closed by this header as a whole; only the site's own word counts.
      if (window.location.origin === SITE_URL && /noindex/i.test(res.headers.get('x-robots-tag') ?? '')) facts.noindex = true
      pages.set(path, facts)
      for (const to of links) linked.set(to, [...(linked.get(to) ?? []), path])
    }
    onStep(pages.size, paths.length)
  }, stop)

  // Pages that are linked but not in the sitemap: only whether they open.
  const deadLinks: DeadLink[] = []
  await each([...linked.keys()].filter((to) => !pages.has(to)), async (to) => {
    const res = await get(to, stop, 'HEAD')
    if (!res?.ok) deadLinks.push({ to, status: res?.status ?? 0, from: linked.get(to)! })
  }, stop)
  for (const [path, page] of pages) if (page.status === 200) page.inbound = (linked.get(path) ?? []).filter((from) => from !== path).length
  for (const [path, page] of pages) if (page.status !== 200 && linked.has(path)) deadLinks.push({ to: path, status: page.status, from: linked.get(path)! })

  return { at: new Date().toISOString(), pages: paths.map((p) => pages.get(p)!), files, deadLinks, closedBots: closedIn(texts['/robots.txt'] ?? '') }
}

const KEY = 'maze_seo_check'

export function lastCheck(): CheckResult | null {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) ?? 'null') as CheckResult | null
    return r && Array.isArray(r.pages) && Array.isArray(r.files) && Array.isArray(r.deadLinks) && Array.isArray(r.closedBots) ? r : null
  } catch { return null }
}

export function keepCheck(r: CheckResult): void {
  // A browser that keeps nothing shows the result until the page is closed.
  try { localStorage.setItem(KEY, JSON.stringify(r)) } catch {}
}
