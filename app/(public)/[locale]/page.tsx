import type { Metadata } from 'next'
import type { Project } from '@/lib/types'
import { setRequestLocale, getTranslations } from 'next-intl/server'
import { routing } from '@/i18n/routing'
import { Hero }            from '@/components/home/Hero'
import { Marquee }         from '@/components/home/Marquee'
import { FeaturedWork }    from '@/components/home/FeaturedWork'
import { AboutSection }    from '@/components/home/AboutSection'
import { ServicesSection } from '@/components/home/ServicesSection'
import { ProcessSection }  from '@/components/home/ProcessSection'
import { CTASection }      from '@/components/home/CTASection'
import { PartnersSection } from '@/components/home/PartnersSection'
import { WorldMapSection } from '@/components/home/WorldMapSection'
import { TestimonialsSection } from '@/components/home/TestimonialsSection'
import { InsightsSection } from '@/components/home/InsightsSection'
import { JsonLd } from '@/components/JsonLd'
import { testimonialsJsonLd } from '@/lib/jsonLd'
import {
  publishedPosts, publishedProjects, sitePartners, siteSettings, siteStats, siteTestimonials, siteWorldMap,
} from '@/lib/published'
import { postsIn } from '@/lib/postText'
import { localizeStats } from '@/lib/homeStats'
import { sectionCountries } from '@/lib/geo/mapData'
import { pageMeta } from '@/lib/pageMeta'
import { PageQuestions } from '@/components/PageQuestions'

interface Props {
  params: { locale: string }
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }))
}

const KEYWORDS: Record<string, string[]> = {
  uz: [
    'brending studiya Toshkent',
    'brending agentligi Oʻzbekiston',
    'firma uslubi Toshkent',
    'logotip yaratish',
    'logotip dizayni Toshkent',
    'brend neymingi',
    'qadoq dizayni Oʻzbekiston',
    'brendbuk',
    'brend strategiyasi',
    'dizayn studiya Toshkent',
    'MAZE Studio',
  ],
  ru: [
    'брендинг студия Ташкент',
    'брендинговое агентство Узбекистан',
    'фирменный стиль Ташкент',
    'разработка логотипа',
    'айдентика Ташкент',
    'нейминг бренда Ташкент',
    'упаковка дизайн Узбекистан',
    'брендбук',
    'визуальная идентичность',
    'стратегия бренда Центральная Азия',
    'дизайн студия Ташкент',
    'MAZE Studio',
  ],
}

// The title and the description live with the first screen's own texts
// (messages, `hero`), where the page's Markdown twin reads them too.
export async function generateMetadata({ params: { locale } }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: 'hero' })
  return pageMeta({
    locale,
    title: t('metaTitle'),
    description: t('metaDesc'),
    keywords: KEYWORDS[locale],
  })
}

/**
 * Six of the published projects, freshly shuffled. The draw happens here, on
 * the server, each time the page is built anew (every few minutes, see
 * lib/published), so the server HTML and the hydrated DOM agree on which six.
 * Doing it inside the client component meant two different draws and a
 * hydration error on the busiest page.
 */
function pickSix(projects: Project[]): Project[] {
  const copy = [...projects]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy.slice(0, 6)
}

export default async function HomePage({ params: { locale } }: Props) {
  setRequestLocale(locale)
  const [featuredProjects, partners, testimonials, posts, settings, worldMap, homeStats, tp, tm, tt] = await Promise.all([
    publishedProjects(),
    sitePartners(),
    siteTestimonials(),
    publishedPosts(),
    siteSettings(),
    siteWorldMap(),
    siteStats(),
    getTranslations({ locale, namespace: 'partners' }),
    getTranslations({ locale, namespace: 'worldMap' }),
    getTranslations({ locale, namespace: 'testimonialsSection' }),
  ])

  const stats = localizeStats(homeStats, locale)

  return (
    <>
      {testimonials.length > 0 && <JsonLd id="ld-reviews" data={testimonialsJsonLd(testimonials, locale)} />}
      <Hero stats={stats} />
      <Marquee />
      <WorldMapSection
        countries={sectionCountries(worldMap, locale)}
        heading={tm('heading')}
      />
      {featuredProjects.length > 0 && <FeaturedWork projects={pickSix(featuredProjects)} />}
      <AboutSection stats={stats} />
      <PartnersSection
        partners={partners}
        label={tp('label')}
        heading={tp('heading')}
      />
      <TestimonialsSection
        testimonials={testimonials}
        locale={locale}
        label={tt('label')}
        heading={tt('heading')}
      />
      <ServicesSection />
      <ProcessSection />
      <InsightsSection posts={postsIn(posts, locale).slice(0, 3)} locale={locale} />
      <PageQuestions path="" locale={locale} />
      <CTASection email={settings.email || 'go@themaze.uz'} />
    </>
  )
}
