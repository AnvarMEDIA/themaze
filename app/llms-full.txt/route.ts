import { getPublishedPosts } from '@/lib/posts'
import { postLocales, postText } from '@/lib/postText'
import { getPublishedProjects } from '@/lib/portfolio'
import { getPartners } from '@/lib/partners'
import { getSettings } from '@/lib/settings'
import { getInternshipSettings } from '@/lib/internshipStore'
import { seoSettings } from '@/lib/published'
import { NO_SEO } from '@/lib/seoSettings'
import { SITE_URL, localeHref } from '@/lib/seo'
import {
  SUMMARY_EN,
  SUMMARY_RU,
  SUMMARY_UZ,
  citationSection,
  clean,
  clientsSection,
  contactSection,
  creditsSection,
  factsSection,
  extraSection,
  faqSection,
  servicesDetail,
  workDetail,
} from '@/lib/llms'

// llms-full.txt — the expanded companion to /llms.txt. Includes the full
// text of published articles and service detail so AI answer engines can
// read and cite the actual content, not just links. Built from real data.
export const dynamic = 'force-dynamic'

export async function GET() {
  const [posts, projects, partners, settings, internship, seo] = await Promise.all([
    getPublishedPosts(),
    getPublishedProjects(),
    getPartners(),
    getSettings().catch(() => null),
    getInternshipSettings().catch(() => null),
    seoSettings().catch(() => NO_SEO),
  ])

  const articles = posts.flatMap((p) => postLocales(p).map((l) => {
    const { title, excerpt, body } = postText(p, l)
    return `### ${title}\n${localeHref(l, `insights/${p.slug}`)}\nPublished: ${p.publishedAt?.slice(0, 10)} · Author: ${p.author}\n\n${[excerpt, clean(body)].filter(Boolean).join('\n\n')}`
  })).join('\n\n---\n\n')

  const clients   = clientsSection(projects, partners)
  const contact   = contactSection(settings)
  const email     = settings?.email ? ` Contact: ${settings.email}.` : ''
  const creditsEn = creditsSection(projects, 'en')
  const creditsRu = creditsSection(projects, 'ru', '####')
  const creditsUz = creditsSection(projects, 'uz', '####')

  const body = `# MAZE Studio — Full content for LLMs

> ${SUMMARY_EN}${email} A shorter index is at ${SITE_URL}/llms.txt.

## Facts
${factsSection(settings?.email, { internship: internship?.open })}
${extraSection(seo)}${contact ? `\n## Contact\n${contact}\n- Contact form: ${SITE_URL}/contact\n` : ''}${clients ? `\n## Clients\n${clients}\n` : ''}
## Working with the studio
${faqSection('en', seo)}

## Services
${servicesDetail('en', seo)}

## Selected work
${workDetail(projects)}
${creditsEn ? `\n## Who designed these brands\n${creditsEn}\n` : ''}${articles ? `\n## Articles (full text)\n${articles}\n` : ''}
## На русском

> ${SUMMARY_RU}

Русская версия каждой страницы доступна по префиксу /ru — например ${SITE_URL}/ru/services.

### Частые вопросы
${faqSection('ru', seo, '####')}

### Услуги
${servicesDetail('ru', seo)}
${creditsRu ? `\n### Кто разработал эти бренды\n${creditsRu}\n` : ''}
## Oʻzbekcha

> ${SUMMARY_UZ}

Har bir sahifaning oʻzbekcha versiyasi /uz prefiksi bilan ochiladi — masalan, ${SITE_URL}/uz/services.

### Koʻp beriladigan savollar
${faqSection('uz', seo, '####')}

### Xizmatlar
${servicesDetail('uz', seo)}
${creditsUz ? `\n### Bu brendlarni kim ishlab chiqqan\n${creditsUz}\n` : ''}
## Using this content
${citationSection()}
`

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=86400',
    },
  })
}
