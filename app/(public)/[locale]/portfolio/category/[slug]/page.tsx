import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { routing } from '@/i18n/routing'
import { getPathname, Link } from '@/i18n/navigation'
import { PortfolioGrid } from '@/components/portfolio/PortfolioGrid'
import { publishedProjects } from '@/lib/published'
import { JsonLd } from '@/components/JsonLd'
import { breadcrumbJsonLd, collectionPageJsonLd, freshest, portfolioListJsonLd, homeCrumb, portfolioCrumb } from '@/lib/jsonLd'
import { pageMeta, SITE_URL } from '@/lib/seo'
import { missingPage } from '@/lib/missingPage'
import { VALID_CATEGORIES, categoryLabel } from '@/lib/utils'
import type { ProjectCategory } from '@/lib/types'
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
  const label = categoryLabel(params.slug, params.locale)
  const title = pick(params.locale, {
    en: `${label} — Portfolio Work in Tashkent`,
    ru: `${label} — портфолио студии в Ташкенте`,
    uz: `${label} — Toshkentdagi studiya portfoliosi`,
  })
  const description = pick(params.locale, {
    en: `MAZE Studio ${label.toLowerCase()} case studies. A Tashkent-based branding studio working with brands across Uzbekistan and Central Asia.`,
    ru: `Кейсы MAZE Studio в категории «${label}». Брендинговая студия в Ташкенте, проекты для компаний Узбекистана и Центральной Азии.`,
    uz: `MAZE Studio keyslari: «${label}» yoʻnalishi. Toshkentdagi brending studiyasi Oʻzbekiston va Markaziy Osiyo kompaniyalari bilan ishlaydi.`,
  })
  return pageMeta({
    locale: params.locale,
    path: `portfolio/category/${params.slug}`,
    title,
    description,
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

      <section className="pt-28 pb-12 px-6 md:px-10 border-b border-maze-border">
        <div className="max-w-[1440px] mx-auto">
          <p className="label-sm text-maze-lime mb-5">
            {pick(params.locale, { en: 'Category', ru: 'Категория', uz: 'Kategoriya' })}
          </p>
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 mb-10">
            <h1 className="display-md text-maze-cream max-w-xl">
              {pick(params.locale, { en: `${label} — our work`, ru: `${label} — наши работы`, uz: `${label} — bizning ishlarimiz` })}
            </h1>
            <p className="body-lg text-maze-muted max-w-sm md:text-right">
              {t('projectCount', { count: matching.length })}
            </p>
          </div>
          {/* Intro copy — the actual reason this page can rank. Without
              200+ words of context Google treats it as a thin filter
              page; with them it competes for category-keyword queries
              ("брендинг агентство Ташкент" etc). */}
          {(() => {
            const intro = t.raw('categoryIntro') as Record<string, string> | undefined
            const text  = intro?.[params.slug]
            return text ? (
              <p className="body-lg text-maze-muted max-w-3xl leading-relaxed">{text}</p>
            ) : null
          })()}

          {/* The category slugs and the service slugs are the same set, and
              the two clusters compete for the same queries while never
              linking to each other. Services already surface selected work;
              this closes the loop in the other direction. */}
          {serviceName && (
            <Link
              href={`/services/${params.slug}`}
              className="inline-flex items-center gap-2 mt-8 label-sm px-5 py-3 border border-maze-lime/40 rounded-full text-maze-lime transition-colors duration-200 hover:bg-maze-lime hover:text-maze-ink active:scale-[0.97]"
            >
              {serviceLink} →
            </Link>
          )}
        </div>
      </section>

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
