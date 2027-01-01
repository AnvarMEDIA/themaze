import type { Metadata } from 'next'
import { setRequestLocale, getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { permanentRedirect } from '@/i18n/navigation'
import { PortfolioGrid } from '@/components/portfolio/PortfolioGrid'
import { MIN_PROJECTS_TO_INDEX, workForClient } from '@/lib/portfolio'
import { publishedProjects } from '@/lib/published'
import { JsonLd } from '@/components/JsonLd'
import { breadcrumbJsonLd, freshest, portfolioListJsonLd, homeCrumb, portfolioCrumb, clientWorkJsonLd } from '@/lib/jsonLd'
import { SITE_URL } from '@/lib/seo'
import { pageMeta } from '@/lib/pageMeta'
import { missingPage } from '@/lib/missingPage'
import { pick } from '@/lib/locale'

interface Props {
  params: { locale: string; slug: string }
}

/**
 * Made for each visit, unlike the rest of the site: most of these addresses
 * redirect to the client's one project, and Next 14 answers a redirect that
 * it has kept without saying where to (no Location). The projects themselves
 * come from the kept copy, so there is little to wait for.
 */
export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = workForClient(await publishedProjects(), params.slug)
  if (!data) return missingPage(params.locale)
  const title = pick(params.locale, {
    en: `Work for ${data.clientName}`,
    ru: `Работы для ${data.clientName}`,
    uz: `${data.clientName} uchun ishlar`,
  })
  const description = pick(params.locale, {
    en: `Every MAZE Studio project for ${data.clientName} — branding, identity, packaging and digital design, made in Tashkent.`,
    ru: `Все проекты MAZE Studio для бренда ${data.clientName}: брендинг, айдентика, упаковка и цифровой дизайн из Ташкента.`,
    uz: `MAZE Studio ${data.clientName} brendi uchun qilgan barcha loyihalar: brending, firma uslubi, qadoq va raqamli dizayn. Toshkent.`,
  })
  return pageMeta({
    locale: params.locale,
    path: `portfolio/client/${params.slug}`,
    title,
    description,
  })
}

export default async function PortfolioClientPage({ params }: Props) {
  const data = workForClient(await publishedProjects(), params.slug)
  if (!data) notFound()
  setRequestLocale(params.locale)

  // One project: its own page says it better, so it answers for the client.
  // Permanent, which hands over what this address has earned in search;
  // a second project brings the page back.
  if (data.projects.length < MIN_PROJECTS_TO_INDEX) {
    permanentRedirect({ href: `/portfolio/${data.projects[0]!.slug}`, locale: params.locale })
  }

  const t = await getTranslations({ locale: params.locale, namespace: 'portfolio' })

  const crumbs = breadcrumbJsonLd([
    homeCrumb(params.locale, pick(params.locale, { en: 'Home', ru: 'Главная', uz: 'Bosh sahifa' })),
    portfolioCrumb(params.locale, pick(params.locale, { en: 'Portfolio', ru: 'Портфолио', uz: 'Portfolio' })),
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
          <p className="label-sm text-maze-lime mb-5">{pick(params.locale, { en: 'Client', ru: 'Клиент', uz: 'Mijoz' })}</p>
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
            <h1 className="display-md text-maze-cream max-w-xl">
              {pick(params.locale, { en: `Work for ${data.clientName}`, ru: `Работы для ${data.clientName}`, uz: `${data.clientName} uchun ishlar` })}
            </h1>
            <p className="body-lg text-maze-muted max-w-sm md:text-right">
              {t('projectCount', { count: data.projects.length })}
            </p>
          </div>
        </div>
      </section>

      <section className="pt-12 pb-24 px-6 md:px-10">
        <div className="max-w-[1440px] mx-auto">
          {/* The one heading between the client's name and a wall of images. */}
          <h2 className="sr-only">
            {pick(params.locale, { en: `Work for ${data.clientName}`, ru: `Работы для ${data.clientName}`, uz: `${data.clientName} uchun ishlar` })}
          </h2>
          <PortfolioGrid projects={data.projects} />
        </div>
      </section>
    </div>
  )
}
