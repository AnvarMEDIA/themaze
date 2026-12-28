import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import Image from 'next/image'
import { Link } from '@/i18n/navigation'
import { routing } from '@/i18n/routing'
import { publishedProjects, serviceCovers } from '@/lib/published'
import { JsonLd } from '@/components/JsonLd'
import {
  breadcrumbJsonLd,
  faqJsonLd,
  homeCrumb,
} from '@/lib/jsonLd'
import { pageMeta, SITE_URL } from '@/lib/seo'
import { missingPage } from '@/lib/missingPage'
import { PageTitle } from '@/components/ui/PageTitle'
import { Arrow } from '@/components/ui/Arrow'
import type { ProjectCategory } from '@/lib/types'
import { SERVICE_SLUGS, isServiceSlug } from '@/lib/services'
import { logoBlocks, serviceContent } from '@/lib/serviceContent'
import { logoWorks } from '@/lib/logoWork'
import { casesByService, NAME_GENERATOR_URL } from '@/lib/serviceLinks'
import { LogoCompare, LogoWorks } from '@/components/services/LogoSections'
import { RelatedServices } from '@/components/services/RelatedServices'
import { RequestForm } from '@/components/services/RequestForm'
import { coverAltFor } from '@/lib/serviceCovers'
import { ServiceCover } from '@/components/services/ServiceCover'
import { pick } from '@/lib/locale'
import { projectText } from '@/lib/projectText'

interface Props {
  params: { locale: string; slug: string }
}

export function generateStaticParams() {
  return routing.locales.flatMap((locale) =>
    SERVICE_SLUGS.map((slug) => ({ locale, slug })),
  )
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  if (!isServiceSlug(params.slug)) return missingPage(params.locale)
  const cover = (await serviceCovers())[params.slug]
  const { metaTitle, metaDescription: metaDesc } = serviceContent(params.locale, params.slug)
  // The link preview: the cover, cut to 1200×630 when it was uploaded; else the service's card.
  const image = cover.coverDesktop && cover.coverOg
    ? { url: cover.coverOg, width: 1200, height: 630, type: 'image/jpeg', alt: coverAltFor(params.slug, cover, params.locale) }
    : { url: `${SITE_URL}/api/og/service/${params.locale}/${params.slug}`, width: 1200, height: 630, type: 'image/png', alt: 'MAZE Studio — Service' }
  return pageMeta({
    locale: params.locale,
    path: `services/${params.slug}`,
    title: metaTitle,
    description: metaDesc,
    images: [image],
  })
}

export default async function ServiceClusterPage({ params }: Props) {
  if (!isServiceSlug(params.slug)) notFound()
  setRequestLocale(params.locale)
  const { locale, slug } = params

  const [tLabels, tCommon, projects, covers] = await Promise.all([
    getTranslations({ locale, namespace: 'servicesPage.cluster._labels' }),
    getTranslations({ locale, namespace: 'servicesPage' }),
    publishedProjects(),
    serviceCovers(),
  ])
  const cover = covers[slug]

  const content = serviceContent(locale, slug)
  // The logo is not a portfolio category: its page shows logos picked from
  // the cases, sets a logo against an identity, and ends with the form.
  const logo = slug === 'logo' ? logoBlocks(locale) : null

  const related = casesByService(projects)[slug]
  // The category of the same name, once there is a case in it.
  const inCategory = projects.some((p) => p.categories.includes(slug as ProjectCategory))

  const crumbs = breadcrumbJsonLd([
    homeCrumb(locale, pick(locale, { en: 'Home', ru: 'Главная', uz: 'Bosh sahifa' })),
    {
      name: pick(locale, { en: 'Services', ru: 'Услуги', uz: 'Xizmatlar' }),
      url:  `${SITE_URL}${locale === 'en' ? '' : '/' + locale}/services`,
    },
    {
      name: content.title,
      url:  `${SITE_URL}${locale === 'en' ? '' : '/' + locale}/services/${slug}`,
    },
  ])

  const serviceLd = {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: content.title,
    description: content.metaDescription,
    serviceType: content.title,
    provider: { '@id': `${SITE_URL}/#organization` },
    areaServed: ['Uzbekistan', 'Kazakhstan', 'Kyrgyzstan', 'Tajikistan'],
    inLanguage: locale,
    url: `${SITE_URL}${locale === 'en' ? '' : '/' + locale}/services/${slug}`,
    // Only when the page itself names the price (lib/prices).
    ...(content.priceFrom !== null ? {
      offers: {
        '@type': 'Offer',
        priceCurrency: 'USD',
        priceSpecification: { '@type': 'PriceSpecification', priceCurrency: 'USD', minPrice: content.priceFrom },
      },
    } : {}),
  }

  const approach = (
    <section className="px-6 md:px-10 py-16 md:py-24 border-b border-maze-border">
      <div className="max-w-[1440px] mx-auto">
        <h2 className="display-md text-maze-cream mb-12 max-w-2xl">
          {tLabels('approach')}
        </h2>
        <ol className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-10">
          {content.approach.map((step, i) => (
            <li key={i} className="flex gap-6">
              <span className="label-sm text-maze-lime tabular-nums shrink-0 mt-1">
                {String(i + 1).padStart(2, '0')}
              </span>
              <div>
                <h3 className="heading-md text-maze-cream mb-2">{step.title}</h3>
                <p className="body-lg text-maze-muted leading-relaxed">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )

  const deliverables = (
    <section className="px-6 md:px-10 py-16 md:py-24 border-b border-maze-border">
      <div className="max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-3 gap-12">
        <div className="lg:col-span-2">
          <h2 className="heading-lg text-maze-cream mb-8">
            {tLabels('deliverables')}
          </h2>
          <ul className="space-y-3">
            {content.deliverables.map((d) => (
              <li key={d} className="flex items-start gap-3">
                <span className="w-1.5 h-1.5 rounded-full bg-maze-lime shrink-0 mt-3" />
                <span className="body-lg text-maze-cream">{d}</span>
              </li>
            ))}
          </ul>
        </div>
        {(content.timeline || content.pricing) && (
          <aside className="space-y-8">
            {content.timeline && (
              <div>
                <p className="label-sm text-maze-muted mb-2">{tLabels('timeline')}</p>
                <p className="body-lg text-maze-cream leading-relaxed">{content.timeline}</p>
              </div>
            )}
            {content.pricing && (
              <div>
                <p className="label-sm text-maze-muted mb-2">{tLabels('pricing')}</p>
                <p className="body-lg text-maze-cream leading-relaxed">{content.pricing}</p>
              </div>
            )}
          </aside>
        )}
      </div>
    </section>
  )

  return (
    <article className="pt-28 min-h-screen">
      <JsonLd
        data={[
          crumbs,
          serviceLd,
          faqJsonLd(content.faq.map((f) => ({ question: f.q, answer: f.a })), locale),
        ]}
      />

      {/* Hero */}
      <header className="px-6 md:px-10 pb-14 border-b border-maze-border">
        <div className="max-w-[1440px] mx-auto">
          <Link
            href="/services"
            className="label-sm text-maze-muted hover:text-maze-lime transition-colors mb-8 inline-flex items-center gap-2"
          >
            ← {tLabels('back')}
          </Link>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 mt-6">
            <div>
              <p className="label-sm text-maze-lime mb-4">{tLabels('service')}</p>
              <PageTitle className="display-md text-maze-cream mb-4">{content.h1}</PageTitle>
              <p className="heading-md text-maze-muted">{content.tagline}</p>
            </div>
            <div className="flex flex-col gap-4 lg:items-end lg:justify-end">
              {logo ? (
                <a
                  href="#request"
                  className="inline-flex items-center gap-2 self-start lg:self-end px-6 py-3 bg-maze-lime text-maze-ink font-bold rounded-full label-sm hover:bg-maze-paper transition-[color,background-color,transform] duration-150 active:scale-[0.97]"
                >
                  {tLabels('cta')}
                  <Arrow direction="down" className="text-base" />
                </a>
              ) : (
                <Link
                  href={`/contact?service=${slug}`}
                  className="inline-flex items-center gap-2 self-start lg:self-end px-6 py-3 bg-maze-lime text-maze-ink font-bold rounded-full label-sm hover:bg-maze-paper transition-colors"
                >
                  {tLabels('cta')}
                  <Arrow direction="up-right" className="text-base" />
                </Link>
              )}
              {/* A service with no project yet has no category page to show. */}
              {related.length > 0 && (
                <Link
                  href={`/portfolio/category/${slug}`}
                  className="label-sm text-maze-muted hover:text-maze-cream transition-colors"
                >
                  {tLabels('seePortfolio')} →
                </Link>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Cover: the whole width, between the hero and the intro. Without a desktop picture, nothing at all. */}
      {cover.coverDesktop && (
        <ServiceCover
          desktop={cover.coverDesktop}
          mobile={cover.coverMobile}
          alt={coverAltFor(slug, cover, locale)}
        />
      )}

      {/* Intro */}
      <section className="px-6 md:px-10 py-16 md:py-20 border-b border-maze-border">
        <div className="max-w-3xl mx-auto">
          <p className="body-lg text-maze-cream leading-relaxed whitespace-pre-line">
            {content.intro}
          </p>
        </div>
      </section>

      {/* A logo: what you get first, then how it is made. */}
      {logo ? <>{deliverables}{approach}</> : <>{approach}{deliverables}</>}

      {slug === 'naming' && (
        <section className="px-6 md:px-10 py-12 md:py-16 border-b border-maze-border">
          <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-x-10 gap-y-6">
            <p className="body-lg text-maze-muted max-w-xl leading-relaxed">{tLabels('generatorLead')}</p>
            <a
              href={NAME_GENERATOR_URL}
              target="_blank"
              rel="noopener"
              className="inline-flex shrink-0 items-center gap-2 self-start sm:self-auto px-6 py-3 border border-maze-lime/40 rounded-full label-sm text-maze-lime transition-[color,background-color,transform] duration-150 hover:bg-maze-lime hover:text-maze-ink active:scale-[0.97]"
            >
              {tLabels('generator')} <Arrow direction="up-right" className="text-base" />
            </a>
          </div>
        </section>
      )}

      {logo && <LogoWorks works={logoWorks(projects)} text={logo.works} locale={locale} />}
      {logo && <LogoCompare text={logo.compare} />}

      {/* Cases that show this service; each page has its own (lib/serviceLinks) */}
      {related.length > 0 && (
        <section className="px-6 md:px-10 py-16 md:py-24 border-b border-maze-border">
          <div className="max-w-[1440px] mx-auto">
            {/* On a phone the link goes under the heading: in Russian, side by side they were wider than the screen. */}
            <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3 mb-10">
              <h2 className="display-md text-maze-cream">{tLabels('selectedWork')}</h2>
              <Link
                href={inCategory ? `/portfolio/category/${slug}` : '/portfolio'}
                className="label-sm text-maze-muted hover:text-maze-lime transition-colors sm:whitespace-nowrap"
              >
                {tLabels('seePortfolio')} →
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-10">
              {related.map((project) => {
                const title = projectText(project, locale).title
                return (
                  <Link
                    key={project.id}
                    href={`/portfolio/${project.slug}`}
                    className="group block"
                    data-cursor="view"
                  >
                    <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-maze-gray mb-4">
                      {project.coverImage && (
                        <Image
                          src={project.coverImage}
                          alt={title}
                          fill
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                          className="object-cover transition-transform duration-500 ease-out [@media(hover:hover)]:group-hover:scale-105"
                        />
                      )}
                    </div>
                    <h3 className="font-semibold text-maze-cream group-hover:text-maze-lime transition-colors">
                      {title}
                    </h3>
                    <p className="label-sm text-maze-muted mt-1">{project.client}</p>
                  </Link>
                )
              })}
            </div>
          </div>
        </section>
      )}

      <RelatedServices slug={slug} locale={locale} heading={tLabels('related')} />

      {/* FAQ */}
      <section className="px-6 md:px-10 py-16 md:py-24 border-b border-maze-border">
        <div className="max-w-3xl mx-auto">
          <h2 className="display-md text-maze-cream mb-5">{tLabels('faq')}</h2>
          {/* Who is answering, and from where.
              A retriever quotes a passage, not a page: every chunk taken from
              these pages said "we" and named neither the studio nor the
              city, which makes it unusable in an answer to "who does branding
              in Tashkent". One factual line, next to the questions it belongs
              to — and it reads as normal page furniture to a person too. */}
          <p className="body-lg text-maze-muted mb-12 leading-relaxed">{tLabels('studioLine')}</p>
          <div className="divide-y divide-maze-border border-y border-maze-border">
            {content.faq.map((item, i) => (
              <details key={i} className="group">
                <summary className="flex items-baseline justify-between gap-4 cursor-pointer py-5 list-none [&::-webkit-details-marker]:hidden">
                  <span className="heading-md text-maze-cream group-hover:text-maze-lime transition-colors">
                    {item.q}
                  </span>
                  <span
                    aria-hidden="true"
                    className="label-sm text-maze-muted shrink-0 transition-transform duration-200 group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="body-lg text-maze-muted pb-6 leading-relaxed">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* The form itself on the logo page, the way to it on the others */}
      {logo ? (
        <section id="request" className="px-6 md:px-10 py-16 md:py-24 scroll-mt-20">
          <div className="max-w-3xl mx-auto">
            <h2 className="display-md text-maze-cream mb-5">{logo.formHeading}</h2>
            <p className="body-lg text-maze-muted mb-10 leading-relaxed">{tLabels('ctaBody', { service: content.title })}</p>
            <RequestForm service={slug} />
          </div>
        </section>
      ) : (
        <section className="px-6 md:px-10 py-24 text-center">
          <h2 className="display-md text-maze-cream mb-6">{tCommon('notSureHeading')}</h2>
          <p className="body-lg text-maze-muted max-w-md mx-auto mb-8">
            {tLabels('ctaBody', { service: content.title })}
          </p>
          <Link
            href={`/contact?service=${slug}`}
            className="inline-flex items-center gap-3 px-8 py-4 bg-maze-lime text-maze-ink font-bold rounded-full hover:bg-maze-paper transition-colors"
          >
            {tLabels('cta')} ↗
          </Link>
        </section>
      )}
    </article>
  )
}
