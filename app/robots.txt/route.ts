// robots.txt, written out rather than through Next's MetadataRoute.Robots so
// it can carry comments: two lines pointing readers of the site's text — AI
// assistants, LLM tools — at /llms.txt and /sitemap.md. Comments are not
// crawl rules and nothing is obliged to read them.
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.maze.uz'

// AI answer-engine / LLM crawlers we explicitly welcome to index and cite
// the public site. They're already covered by `*`, but naming them makes
// the intent unambiguous and future-proof (and some honour a named rule
// over the wildcard).
const AI_BOTS = [
  'GPTBot', 'OAI-SearchBot', 'ChatGPT-User',      // OpenAI
  'PerplexityBot', 'Perplexity-User',             // Perplexity
  'ClaudeBot', 'anthropic-ai', 'Claude-Web',      // Anthropic
  'Google-Extended',                              // Google Gemini / AI Overviews
  'Applebot-Extended',                            // Apple Intelligence
  'Amazonbot', 'Meta-ExternalAgent', 'FacebookBot',
  'CCBot', 'cohere-ai', 'YouBot', 'DuckAssistBot', 'Bytespider',
]

// The site's icon is served from /api/favicon (it is chosen in the admin),
// so closing /api/ closed the icon too: Google shows one beside a result
// only if it may fetch it, and Search Console listed it as "Blocked by
// robots.txt". The longer path wins over the shorter one, so the rest of
// /api/ stays closed. The admin panel is not named here: the file is public,
// and the panel says `noindex` itself (middleware.ts, app/login/layout.tsx).
// No `$` at the end: the page asks for it with ?v=….
const RULES = ['Allow: /', 'Allow: /api/favicon', 'Disallow: /api/']

export function GET() {
  const body = [
    `# A short guide to this site for AI assistants: ${SITE_URL}/llms.txt`,
    `# Every page as Markdown, by topic: ${SITE_URL}/sitemap.md`,
    'User-Agent: *',
    ...RULES,
    '',
    ...AI_BOTS.map((bot) => `User-Agent: ${bot}`),
    ...RULES,
    '',
    `Host: ${SITE_URL}`,
    `Sitemap: ${SITE_URL}/sitemap.xml`,
    '',
  ].join('\n')
  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=0, s-maxage=3600' },
  })
}
