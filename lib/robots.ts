import { AI_BOTS } from './aiBots'

// The site's icon is served from /api/favicon (it is chosen in the admin),
// so closing /api/ closed the icon too: Google shows one beside a result
// only if it may fetch it, and Search Console listed it as "Blocked by
// robots.txt". The longer path wins over the shorter one, so the rest of
// /api/ stays closed. The admin panel is not named here: the file is public,
// and the panel says `noindex` itself (middleware.ts, app/login/layout.tsx).
// No `$` at the end: the page asks for it with ?v=….
const RULES = ['Allow: /', 'Allow: /api/favicon', 'Disallow: /api/']

/** robots.txt, with the crawlers in `closed` (ids of lib/aiBots) turned away. */
export function robotsText(siteUrl: string, closed: readonly string[] = []): string {
  const names = (shut: boolean) => AI_BOTS.filter((b) => closed.includes(b.id) === shut).flatMap((b) => b.names).map((n) => `User-Agent: ${n}`)
  return [
    `# A short guide to this site for AI assistants: ${siteUrl}/llms.txt`,
    `# Every page as Markdown, by topic: ${siteUrl}/sitemap.md`,
    'User-Agent: *',
    ...RULES,
    '',
    ...(names(false).length ? [...names(false), ...RULES, ''] : []),
    ...(names(true).length ? [...names(true), 'Disallow: /', ''] : []),
    `Host: ${siteUrl}`,
    `Sitemap: ${siteUrl}/sitemap.xml`,
    '',
  ].join('\n')
}
