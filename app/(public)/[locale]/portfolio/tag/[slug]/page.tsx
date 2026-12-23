import type { Metadata } from 'next'
import { setRequestLocale, getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { routing } from '@/i18n/routing'
import { PortfolioGrid } from '@/components/portfolio/PortfolioGrid'
import { getTagSlugs, getProjectsByTagSlug, indexedTagsOf } from '@/lib/portfolio'
import { permanentRedirect } from '@/i18n/navigation'
import { VALID_CATEGORIES } from '@/lib/utils'
import { JsonLd } from '@/components/JsonLd'
import { breadcrumbJsonLd, collectionPageJsonLd, freshest, portfolioListJsonLd, homeCrumb, portfolioCrumb } from '@/lib/jsonLd'
import { pageMeta, notFoundMetadata, SITE_URL } from '@/lib/seo'
import { pick } from '@/lib/locale'

interface Props {
  params: { locale: string; slug: string }
}

export const dynamic = 'force-dynamic'

export async function generateStaticParams() {
  const tags = await getTagSlugs(2).catch(() => [])
  return routing.locales.flatMap((locale) =>
    tags.map(({ slug }) => ({ locale, slug })),
  )
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await getProjectsByTagSlug(params.slug)
  if (!data) return notFoundMetadata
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

export default async function PortfolioTagPage({ params }: Props) {
  const data = await getProjectsByTagSlug(params.slug)
  if (!data) notFound()
  setRequestLocale(params.locale)

  // A tag named as a category ("rebranding"): the category's page is the
  // same list with an introduction, so it answers for both.
  if (VALID_CATEGORIES.includes(params.slug) && data.projects.some((p) => (p.categories as string[]).includes(params.slug))) {
    permanentRedirect({ href: `/portfolio/category/${params.slug}`, locale: params.locale })
  }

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

      <section className="pt-28 pb-16 px-6 md:px-10 border-b border-maze-border">
        <div className="max-w-[1440px] mx-auto">
          <p className="label-sm text-maze-lime mb-5">{pick(params.locale, { en: 'Tag', ru: 'Тег', uz: 'Teg' })}</p>
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
            <h1 className="display-md text-maze-cream max-w-xl">
              <span className="text-maze-muted">#</span>{data.tag}
            </h1>
            <p className="body-lg text-maze-muted max-w-sm md:text-right">
              {t('projectCount', { count: data.projects.length })}
            </p>
          </div>
        </div>
      </section>

      <section className="pt-12 pb-24 px-6 md:px-10">
        <div className="max-w-[1440px] mx-auto">
          <h2 className="sr-only">
            {pick(params.locale, { en: `Projects tagged ${data.tag}`, ru: `Проекты по тегу «${data.tag}»`, uz: `«${data.tag}» tegi boʻyicha loyihalar` })}
          </h2>
          <PortfolioGrid projects={data.projects} />
        </div>
      </section>
    </div>
  )
}
