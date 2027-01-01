import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { Link } from '@/i18n/navigation'
import { routing } from '@/i18n/routing'
import { publishedProjects, seoSettings, serviceCovers } from '@/lib/published'
import { JsonLd } from '@/components/JsonLd'
import {
  breadcrumbJsonLd,
  faqJsonLd,
  homeCrumb,
} from '@/lib/jsonLd'
import { SITE_URL } from '@/lib/seo'
import { pageMeta } from '@/lib/pageMeta'
import { questionsFor } from '@/lib/seoSettings'
import { QuestionsSection } from '@/components/PageQuestions'
import { missingPage } from '@/lib/missingPage'
import { PageHeader } from '@/components/ui/PageHeader'
import { CheckList } from '@/components/ui/CheckList'
import { ProjectCard } from '@/components/portfolio/ProjectCard'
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

  const [tLabels, tCommon, projects, covers, seo] = await Promise.all([
    getTranslations({ locale, namespace: 'servicesPage.cluster._labels' }),
    getTranslations({ locale, namespace: 'servicesPage' }),
    publishedProjects(),
    serviceCovers(),
    seoSettings(),
  ])
  const cover = covers[slug]

  const content = serviceContent(locale, slug, undefined, questionsFor(seo, `services/${slug}`, locale))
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
              <span className="label-sm text-maze-muted tabular-nums shrink-0 mt-1.5">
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
          <CheckList items={content.deliverables} />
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
    <article className="min-h-screen">
      <JsonLd
        data={[
          crumbs,
          serviceLd,
          ...(content.faq.length ? [faqJsonLd(content.faq.map((f) => ({ question: f.q, answer: f.a })), locale)] : []),
        ]}
      />

      {/* Hero */}
      <PageHeader
        back={{ href: '/services', label: tLabels('back') }}
        label={tLabels('service')}
        title={content.h1}
        sub={content.tagline}
      >
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mt-8">
          {logo ? (
            <a href="#request" className="btn btn-primary">
              {tLabels('cta')}
              <Arrow direction="down" className="btn-arrow" />
            </a>
          ) : (
            <Link href={`/contact?service=${slug}`} className="btn btn-primary">
              {tLabels('cta')}
              <Arrow direction="up-right" className="btn-arrow" />
            </Link>
          )}
          {/* A service with no project yet has no category page to show. */}
          {related.length > 0 && (
            <Link href={`/portfolio/category/${slug}`} className="link-quiet">
              {tLabels('seePortfolio')}
              <Arrow className="btn-arrow" />
            </Link>
          )}
        </div>
      </PageHeader>

      {/* Cover: the whole width, between the hero and the intro. Without a desktop picture, nothing at all. */}
      {cover.coverDesktop && (
        <ServiceCover
          desktop={cover.coverDesktop}
          mobile={cover.coverMobile}
          alt={coverAltFor(slug, cover, locale)}
        />
      )}

      {/* Intro */}
      <section className="px-6 md:px-10 py-14 md:py-20 border-b border-maze-border">
        <div className="max-w-[1440px] mx-auto">
          <p className="text-lg md:text-xl leading-relaxed text-maze-cream max-w-3xl whitespace-pre-line text-pretty">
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
            <a href={NAME_GENERATOR_URL} target="_blank" rel="noopener" className="btn btn-outline shrink-0 self-start sm:self-auto">
              {tLabels('generator')}
              <Arrow direction="up-right" className="btn-arrow" />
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
              <Link href={inCategory ? `/portfolio/category/${slug}` : '/portfolio'} className="link-quiet sm:whitespace-nowrap">
                {tLabels('seePortfolio')}
                <Arrow className="btn-arrow" />
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-10">
              {related.map((project, i) => <ProjectCard key={project.id} project={project} index={i} />)}
            </div>
          </div>
        </section>
      )}

      <RelatedServices slug={slug} locale={locale} heading={tLabels('related')} />

      {/* FAQ: hidden when the panel says there are no questions here.
          The line under the heading says who is answering, and from where: a
          retriever quotes a passage, not a page, and every passage taken from
          these said "we" and named neither the studio nor the city. */}
      {content.faq.length > 0 && <QuestionsSection heading={tLabels('faq')} lead={tLabels('studioLine')} items={content.faq} />}

      {/* The form itself on the logo page, the way to it on the others */}
      {logo ? (
        <section id="request" className="px-6 md:px-10 py-20 md:py-28 scroll-mt-16 border-t border-maze-border">
          <div className="max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-x-12 gap-y-10">
            <div className="lg:col-span-5">
              <h2 className="display-md text-maze-cream mb-5">{logo.formHeading}</h2>
              <p className="body-lg text-maze-muted max-w-md">{tLabels('ctaBody', { service: content.title })}</p>
            </div>
            <div className="lg:col-span-7"><RequestForm service={slug} /></div>
          </div>
        </section>
      ) : (
        <section className="px-6 md:px-10 py-20 md:py-28 border-t border-maze-border text-center">
          <h2 className="display-md text-maze-cream mb-6">{tCommon('notSureHeading')}</h2>
          <p className="body-lg text-maze-muted max-w-md mx-auto mb-8">
            {tLabels('ctaBody', { service: content.title })}
          </p>
          <Link href={`/contact?service=${slug}`} className="btn btn-primary">
            {tLabels('cta')}
            <Arrow direction="up-right" className="btn-arrow" />
          </Link>
        </section>
      )}
    </article>
  )
}
