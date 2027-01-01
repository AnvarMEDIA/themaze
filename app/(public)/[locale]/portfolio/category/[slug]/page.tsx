import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { routing } from '@/i18n/routing'
import { getPathname, Link } from '@/i18n/navigation'
import { PortfolioGrid } from '@/components/portfolio/PortfolioGrid'
import { publishedProjects } from '@/lib/published'
import { JsonLd } from '@/components/JsonLd'
import { breadcrumbJsonLd, collectionPageJsonLd, freshest, portfolioListJsonLd, homeCrumb, portfolioCrumb } from '@/lib/jsonLd'
import { SITE_URL } from '@/lib/seo'
import { pageMeta } from '@/lib/pageMeta'
import { missingPage } from '@/lib/missingPage'
import { categoryText } from '@/lib/pageTexts'
import { VALID_CATEGORIES, categoryLabel } from '@/lib/utils'
import type { ProjectCategory } from '@/lib/types'
import { Arrow } from '@/components/ui/Arrow'
import { PageHeader } from '@/components/ui/PageHeader'
import { pick } from '@/lib/locale'

interface Props {
  params: { locale: string; slug: string }
}

function isCategory(s: string): s is ProjectCategory {
  return VALID_CATEGORIES.includes(s)
}

export function generateStaticParams() {
  return routing.locales.flatMap((locale) =>
    VALID_CATEGORIES.map((slug) => ({ locale, slug })),
  )
}

const inCategory = async (slug: string) =>
  (await publishedProjects()).filter((p) => p.categories.includes(slug as ProjectCategory))

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  if (!isCategory(params.slug)) return missingPage(params.locale)
  // Empty: only a step on the way to the service (see below).
  if ((await inCategory(params.slug)).length === 0) return { robots: { index: false, follow: true } }
  return pageMeta({
    locale: params.locale,
    path: `portfolio/category/${params.slug}`,
    ...categoryText(params.slug, params.locale),
  })
}

export default async function PortfolioCategoryPage({ params }: Props) {
  if (!isCategory(params.slug)) notFound()
  setRequestLocale(params.locale)

  const [t, allProjects, matching] = await Promise.all([
    getTranslations({ locale: params.locale, namespace: 'portfolio' }),
    publishedProjects(),
    inCategory(params.slug),
  ])
  const label = categoryLabel(params.slug, params.locale)

  // Every category slug has a service page of the same name; if that ever
  // stops being true the link simply doesn't render.
  const serviceName = await getTranslations({
    locale: params.locale,
    namespace: `servicesPage.cluster.${params.slug}`,
  }).then((tc) => tc('title')).catch(() => '')
  const serviceLink = pick(params.locale, { en: `Service: ${serviceName}`, ru: `Услуга: ${serviceName}`, uz: `Xizmat: ${serviceName}` })

  // No project in it yet (motion): on to the service of the same name, which
  // says what the studio does there; the first project opens the page. The
  // browser is sent on by the page itself: it is kept, and Next 14 forgets
  // where a kept redirect leads.
  if (matching.length === 0) {
    const service = getPathname({ href: `/services/${params.slug}`, locale: params.locale })
    return (
      <section className="pt-28 pb-24 px-6 md:px-10 min-h-screen">
        <meta httpEquiv="refresh" content={`0;url=${service}`} />
        <h1 className="display-md text-maze-cream mb-8">{label}</h1>
        <Link href={`/services/${params.slug}`} className="body-lg text-maze-lime underline underline-offset-4">{serviceLink}</Link>
      </section>
    )
  }

  const crumbs = breadcrumbJsonLd([
    homeCrumb(params.locale, pick(params.locale, { en: 'Home', ru: 'Главная', uz: 'Bosh sahifa' })),
    portfolioCrumb(params.locale, pick(params.locale, { en: 'Portfolio', ru: 'Портфолио', uz: 'Portfolio' })),
    {
      name: label,
      url: `${SITE_URL}${params.locale === 'en' ? '' : '/' + params.locale}/portfolio/category/${params.slug}`,
    },
  ])

  return (
    <div className="min-h-screen">
      <JsonLd data={[
        crumbs,
        collectionPageJsonLd({
          path: `/portfolio/category/${params.slug}`,
          name: pick(params.locale, { en: `${label} — our work`, ru: `${label} — наши работы`, uz: `${label} — bizning ishlarimiz` }),
          locale: params.locale,
          dateModified: freshest(matching),
          numberOfItems: matching.length,
        }),
        portfolioListJsonLd(matching, params.locale),
      ]} />

      {/* The intro is why this page can rank: without it Google sees a thin
          filter page. And the category leads to the service of the same name,
          as the service leads to its projects. */}
      <PageHeader
        label={pick(params.locale, { en: 'Category', ru: 'Категория', uz: 'Kategoriya' })}
        title={pick(params.locale, { en: `${label} — our work`, ru: `${label} — наши работы`, uz: `${label} — bizning ishlarimiz` })}
        sub={(t.raw('categoryIntro') as Record<string, string> | undefined)?.[params.slug]}
      >
        {serviceName && (
          <Link href={`/services/${params.slug}`} className="btn btn-outline mt-8">
            {serviceLink}
            <Arrow className="btn-arrow" />
          </Link>
        )}
      </PageHeader>

      <section className="pt-12 pb-24 px-6 md:px-10">
        <div className="max-w-[1440px] mx-auto">
          {/* Names the region the grid lives in — the page had an h1 and then
              nothing else for a parser to hang an answer on. */}
          <h2 className="sr-only">
            {pick(params.locale, { en: `${label} projects`, ru: `Проекты: ${label}`, uz: `Loyihalar: ${label}` })}
          </h2>
          <PortfolioGrid projects={allProjects} activeCategory={params.slug as ProjectCategory} />
        </div>
      </section>
    </div>
  )
}
