import type { Metadata } from 'next'
import { setRequestLocale, getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { routing } from '@/i18n/routing'
import { PortfolioGrid } from '@/components/portfolio/PortfolioGrid'
import { getClientSlugs, getProjectsByClientSlug, MIN_PROJECTS_TO_INDEX } from '@/lib/portfolio'
import { JsonLd } from '@/components/JsonLd'
import { breadcrumbJsonLd, freshest, portfolioListJsonLd, homeCrumb, portfolioCrumb, clientWorkJsonLd } from '@/lib/jsonLd'
import { pageMeta, notFoundMetadata, SITE_URL } from '@/lib/seo'

interface Props {
  params: { locale: string; slug: string }
}

export const dynamic = 'force-dynamic'

export async function generateStaticParams() {
  const clients = await getClientSlugs()
  return routing.locales.flatMap((locale) =>
    clients.map(({ slug }) => ({ locale, slug })),
  )
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await getProjectsByClientSlug(params.slug)
  if (!data) return notFoundMetadata
  const isRu = params.locale === 'ru'
  const title = isRu
    ? `Работы для ${data.clientName}`
    : `Work for ${data.clientName}`
  const description = isRu
    ? `Все проекты MAZE Studio для бренда ${data.clientName}: брендинг, айдентика, упаковка и цифровой дизайн из Ташкента.`
    : `Every MAZE Studio project for ${data.clientName} — branding, identity, packaging and digital design, made in Tashkent.`
  return pageMeta({
    locale: params.locale,
    path: `portfolio/client/${params.slug}`,
    // One project: the project's own page says it better (lib/portfolio).
    ...(data.projects.length < MIN_PROJECTS_TO_INDEX ? { robots: { index: false, follow: true } } : {}),
    title,
    description,
  })
}

export default async function PortfolioClientPage({ params }: Props) {
  const data = await getProjectsByClientSlug(params.slug)
  if (!data) notFound()
  setRequestLocale(params.locale)

  const t = await getTranslations({ locale: params.locale, namespace: 'portfolio' })

  const isRu = params.locale === 'ru'
  const crumbs = breadcrumbJsonLd([
    homeCrumb(params.locale, isRu ? 'Главная' : 'Home'),
    portfolioCrumb(params.locale, isRu ? 'Портфолио' : 'Portfolio'),
    {
      name: data.clientName,
      url:  `${SITE_URL}${params.locale === 'en' ? '' : '/' + params.locale}/portfolio/client/${params.slug}`,
    },
  ])

  return (
    <div className="min-h-screen">
      <JsonLd data={[
        crumbs,
        {
          ...clientWorkJsonLd(data.clientName, params.slug, params.locale),
          // The freshest piece of work shown here — the same date the sitemap
          // reports for this URL.
          ...(freshest(data.projects) ? { dateModified: freshest(data.projects) } : {}),
        },
        portfolioListJsonLd(data.projects, params.locale),
      ]} />

      <section className="pt-28 pb-16 px-6 md:px-10 border-b border-maze-border">
        <div className="max-w-[1440px] mx-auto">
          <p className="label-sm text-maze-lime mb-5">{isRu ? 'Клиент' : 'Client'}</p>
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
            <h1 className="display-md text-maze-cream max-w-xl">
              {isRu ? `Работы для ${data.clientName}` : `Work for ${data.clientName}`}
            </h1>
            <p className="body-lg text-maze-muted max-w-sm md:text-right">
              {data.projects.length} {data.projects.length === 1 ? t('projectSingular') : t('projectPlural')}
            </p>
          </div>
        </div>
      </section>

      <section className="pt-12 pb-24 px-6 md:px-10">
        <div className="max-w-[1440px] mx-auto">
          {/* The one heading between the client's name and a wall of images. */}
          <h2 className="sr-only">
            {params.locale === 'ru' ? `Работы для ${data.clientName}` : `Work for ${data.clientName}`}
          </h2>
          <PortfolioGrid projects={data.projects} />
        </div>
      </section>
    </div>
  )
}
