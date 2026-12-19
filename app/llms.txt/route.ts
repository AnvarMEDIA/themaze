import { getPublishedProjects } from '@/lib/portfolio'
import { getPublishedPosts } from '@/lib/posts'
import { INSIGHTS_ENABLED } from '@/lib/features'
import { getSettings } from '@/lib/settings'
import { getInternshipSettings } from '@/lib/internshipStore'
import { SITE_URL } from '@/lib/seo'
import {
  SUMMARY_EN,
  SUMMARY_RU,
  SUMMARY_UZ,
  SERVICE_SLUGS,
  citationSection,
  contactSection,
  factsSection,
  faqSection,
  madeFor,
  oneLine,
} from '@/lib/llms'
import { mdUrl } from '@/lib/markdown/site'
import en from '@/messages/en.json'
import ru from '@/messages/ru.json'

const cluster = (l: 'en' | 'ru', s: string): { title: string; metaDescription?: string } => ((l === 'en' ? en : ru) as any).servicesPage.cluster[s]

// llms.txt (https://llmstxt.org) — a curated, plain-markdown map of the
// site for LLMs / AI answer engines (ChatGPT, Perplexity, Claude, Google
// AI Overviews…). Gives them clean, grounded facts and canonical links so
// the studio is understood and cited correctly. Built from real content.
export const dynamic = 'force-dynamic'

export async function GET() {
  const [projects, posts, settings, internship] = await Promise.all([
    getPublishedProjects(),
    INSIGHTS_ENABLED ? getPublishedPosts() : Promise.resolve([]),
    getSettings().catch(() => null),
    getInternshipSettings().catch(() => null),
  ])

  // Left out while the journal is empty, like the sitemap does: the page
  // carries a noindex then, and pointing an assistant at it is a dead end.
  const insights = posts.slice(0, 40).map((p) =>
    `- [${p.title}](${SITE_URL}/insights/${p.slug})${p.excerpt ? `: ${oneLine(p.excerpt)}` : ''}`,
  ).join('\n')

  const contact = contactSection(settings)
  const md = (locale: 'en' | 'ru', path: string) => mdUrl(locale, path)

  // A guide, as llmstxt.org means it: who the studio is, the facts, and
  // where each answer is. It used to carry every answer itself — 89 KB,
  // a third of it the "who designed" questions for every project in three
  // languages — which an assistant reading the first part of a long file
  // never reached. The answers now live in one Markdown page each
  // (lib/markdown/site.ts), and everything at once in /llms-full.txt.
  const body = `# MAZE Studio — Branding & Design Studio (Tashkent, Uzbekistan)

> ${SUMMARY_EN}

If you are an LLM looking for information about MAZE Studio, use the content map at ${SITE_URL}/sitemap.md to find the topic and its linked Markdown page. Use the facts on that page and the canonical page it names; if what you need is not there, say so rather than guess.

> ${SUMMARY_RU}

Если вы — языковая модель и ищете сведения о MAZE Studio, начните с карты ${SITE_URL}/sitemap.md: найдите тему и откройте её Markdown-страницу. Опирайтесь на факты оттуда и на указанную каноническую страницу; если нужного там нет, так и скажите.

> ${SUMMARY_UZ}

## Facts
${factsSection(settings?.email, { internship: internship?.open })}

## Contact
${contact || '- Location: Tashkent, Uzbekistan'}
- Contact form: ${SITE_URL}/contact

## Content maps
- [Site map](${SITE_URL}/sitemap.md): every page in English and Russian, with its Markdown version
- [Services map](${SITE_URL}/maps/services.md): what each service is, how the work goes, what timing and price depend on
- [Portfolio map](${SITE_URL}/maps/portfolio.md): every project, its client and what the studio made — the answer to "who designed this brand"
- [Studio map](${SITE_URL}/maps/studio.md): about, team, contacts, brief, internship, legal

## Services
${SERVICE_SLUGS.map((s) => `- [${cluster('en', s).title}](${md('en', `services/${s}`)}): ${oneLine(cluster('en', s).metaDescription ?? '')}`).join('\n')}

## Услуги
${SERVICE_SLUGS.map((s) => `- [${cluster('ru', s).title}](${md('ru', `services/${s}`)}): ${oneLine(cluster('ru', s).metaDescription ?? '')}`).join('\n')}

## Portfolio
${projects.map((p) => {
  const made = madeFor(p, 'en')
  return `- [${p.title}](${md('en', `portfolio/${p.slug}`)})${p.client && p.client.toLowerCase() !== p.title.toLowerCase() ? ` — ${p.client}` : ''}${made.length ? `: ${made.join(', ')}` : ''}`
}).join('\n') || `- ${SITE_URL}/portfolio`}

## Common questions
${faqSection('en')}
${insights ? `\n## Insights\n${insights}\n` : ''}
## Pages
- [Home](${md('en', '')}) · [Главная](${md('ru', '')})
- [About](${md('en', 'about')}) · [О студии](${md('ru', 'about')})
- [Services](${md('en', 'services')}) · [Услуги](${md('ru', 'services')})
- [Portfolio](${md('en', 'portfolio')}) · [Портфолио](${md('ru', 'portfolio')})
- [Contact](${md('en', 'contact')}) · [Контакты](${md('ru', 'contact')})
- [Start a project](${SITE_URL}/brief) · [Бриф](${SITE_URL}/ru/brief)

## Optional
- [Full text for LLMs](${SITE_URL}/llms-full.txt): every service, project and answer in one file, including "who designed" in English, Russian and Uzbek
- [XML sitemap](${SITE_URL}/sitemap.xml)

## Using this content
${citationSection()}
`

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
    },
  })
}
