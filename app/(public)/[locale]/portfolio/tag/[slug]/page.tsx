import type { Metadata } from 'next'
import { setRequestLocale, getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { routing } from '@/i18n/routing'
import { PortfolioGrid } from '@/components/portfolio/PortfolioGrid'
import { indexedTagsOf, tagSlugsOf, workWithTag } from '@/lib/portfolio'
import { publishedProjects } from '@/lib/published'
import { JsonLd } from '@/components/JsonLd'
import { breadcrumbJsonLd, collectionPageJsonLd, freshest, portfolioListJsonLd, homeCrumb, portfolioCrumb } from '@/lib/jsonLd'
import { SITE_URL } from '@/lib/seo'
import { pageMeta } from '@/lib/pageMeta'
import { missingPage } from '@/lib/missingPage'
import { VALID_CATEGORIES } from '@/lib/utils'
import { PageHeader } from '@/components/ui/PageHeader'
import { pick } from '@/lib/locale'

interface Props {
  params: { locale: string; slug: string }
}

export async function generateStaticParams() {
  const tags = tagSlugsOf(await publishedProjects()).filter(({ slug }) => !VALID_CATEGORIES.includes(slug))
  return routing.locales.flatMap((locale) =>
    tags.map(({ slug }) => ({ locale, slug })),
  )
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = workWithTag(await publishedProjects(), params.slug)
  if (!data) return missingPage(params.locale)
  const title = pick(params.locale, {
    en: `${data.tag} — Selected Projects`,
    ru: `${data.tag} — проекты студии`,
    uz: `${data.tag} — studiya loyihalari`,
  })
  // A one-line "projects tagged X" description was under 50 characters, which
  // Google routinely discards in favour of scraped page text. Say what the
  // work actually is and where it was made.
  const description = pick(params.locale, {
    en: `MAZE Studio projects tagged “${data.tag}” — brand identity, packaging, print and digital work from a design studio in Tashkent, Uzbekistan.`,
    ru: `Проекты MAZE Studio с тегом «${data.tag}» — айдентика, упаковка, полиграфия и цифровой дизайн из Ташкента, Узбекистан.`,
    uz: `MAZE Studio loyihalari, «${data.tag}» tegi — firma uslubi, qadoq, poligrafiya va raqamli dizayn. Toshkent, Oʻzbekiston.`,
  })
  return pageMeta({
    locale: params.locale,
    path: `portfolio/tag/${params.slug}`,
    // Most tags are for browsing, not for search (INDEXED_TAGS says which and why).
    ...(indexedTagsOf(data.projects).some((x) => x.slug === params.slug) ? {} : { robots: { index: false, follow: true } }),
    title,
    description,
  })
}

/** A tag named as a category ("rebranding") never gets here: middleware.ts sends it to the category's page. */
export default async function PortfolioTagPage({ params }: Props) {
  const data = workWithTag(await publishedProjects(), params.slug)
  if (!data) notFound()
  setRequestLocale(params.locale)

  const t = await getTranslations({ locale: params.locale, namespace: 'portfolio' })

  const crumbs = breadcrumbJsonLd([
    homeCrumb(params.locale, pick(params.locale, { en: 'Home', ru: 'Главная', uz: 'Bosh sahifa' })),
    portfolioCrumb(params.locale, pick(params.locale, { en: 'Portfolio', ru: 'Портфолио', uz: 'Portfolio' })),
    {
      name: `#${data.tag}`,
      url:  `${SITE_URL}${params.locale === 'en' ? '' : '/' + params.locale}/portfolio/tag/${params.slug}`,
    },
  ])

  return (
    <div className="min-h-screen">
      <JsonLd data={[
        crumbs,
        collectionPageJsonLd({
          path: `/portfolio/tag/${params.slug}`,
          name: `#${data.tag}`,
          locale: params.locale,
          dateModified: freshest(data.projects),
          numberOfItems: data.projects.length,
        }),
        portfolioListJsonLd(data.projects, params.locale),
      ]} />

      <PageHeader
        back={{ href: '/portfolio', label: t('allWork') }}
        label={pick(params.locale, { en: 'Tag', ru: 'Тег', uz: 'Teg' })}
        title={`#${data.tag}`}
      />

      <section className="pt-12 pb-24 px-6 md:px-10">
        <div className="max-w-[1440px] mx-auto">
          <h2 className="sr-only">
            {pick(params.locale, { en: `Projects tagged ${data.tag}`, ru: `Проекты по тегу «${data.tag}»`, uz: `«${data.tag}» tegi boʻyicha loyihalar` })}
          </h2>
          <PortfolioGrid projects={data.projects} filters={false} />
        </div>
      </section>
    </div>
  )
}
