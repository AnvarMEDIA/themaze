import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { routing } from '@/i18n/routing'
import { PortfolioGrid } from '@/components/portfolio/PortfolioGrid'
import { publishedProjects } from '@/lib/published'
import { JsonLd } from '@/components/JsonLd'
import { breadcrumbJsonLd, collectionPageJsonLd, freshest, portfolioListJsonLd, homeCrumb, portfolioCrumb } from '@/lib/jsonLd'
import { pageMeta } from '@/lib/pageMeta'
import { PageQuestions } from '@/components/PageQuestions'
import { PageHeader } from '@/components/ui/PageHeader'
import { pick } from '@/lib/locale'

interface Props {
  params: { locale: string }
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }))
}

export async function generateMetadata({ params: { locale } }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: 'portfolio' })
  return pageMeta({
    locale,
    path: 'portfolio',
    title: t('metaTitle'),
    description: t('metaDesc'),
  })
}

export default async function PortfolioPage({ params: { locale } }: Props) {
  setRequestLocale(locale)
  const t        = await getTranslations({ locale, namespace: 'portfolio' })
  const projects = await publishedProjects()
  const crumbs = breadcrumbJsonLd([
    homeCrumb(locale, pick(locale, { en: 'Home', ru: 'Главная', uz: 'Bosh sahifa' })),
    portfolioCrumb(locale, pick(locale, { en: 'Portfolio', ru: 'Портфолио', uz: 'Portfolio' })),
  ])

  return (
    <div className="min-h-screen">
      <JsonLd data={[
        crumbs,
        collectionPageJsonLd({
          path: '/portfolio',
          name: t('heading'),
          locale,
          description: t('subtitle'),
          dateModified: freshest(projects),
          numberOfItems: projects.length,
        }),
        portfolioListJsonLd(projects, locale),
      ]} />

      <PageHeader
        label={t('label')}
        title={t('heading')}
        sub={t('subtitle')}
      />

      {/* Portfolio grid */}
      <section className="pt-12 pb-24 px-6 md:px-10">
        <div className="max-w-[1440px] mx-auto">
          {/* The grid was an unnamed region: a heading is how a crawler and a
              screen reader know where the list starts and what it is. Visually
              hidden because the h1 above already says it on screen. */}
          <h2 className="sr-only">{t('heading')}</h2>
          <PortfolioGrid projects={projects} />
        </div>
      </section>

      <PageQuestions path="portfolio" locale={locale} />
    </div>
  )
}
