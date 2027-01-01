import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { routing } from '@/i18n/routing'
import { Link } from '@/i18n/navigation'
import { JsonLd } from '@/components/JsonLd'
import { breadcrumbJsonLd, servicesJsonLd, faqJsonLd, homeCrumb } from '@/lib/jsonLd'
import { pageMeta } from '@/lib/pageMeta'
import { seoSettings } from '@/lib/published'
import { questionsFor } from '@/lib/seoSettings'
import { QuestionsSection } from '@/components/PageQuestions'
import { Arrow } from '@/components/ui/Arrow'
import { CheckList } from '@/components/ui/CheckList'
import { PageHeader } from '@/components/ui/PageHeader'
import { SERVICE_SLUGS } from '@/lib/services'
import { generalFaq } from '@/lib/serviceContent'
import { pick } from '@/lib/locale'

interface Props {
  params: { locale: string }
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }))
}

export async function generateMetadata({ params: { locale } }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: 'servicesPage' })
  return pageMeta({
    locale,
    path: 'services',
    title: t('metaTitle'),
    description: t('metaDesc'),
  })
}

export default async function ServicesPage({ params: { locale } }: Props) {
  setRequestLocale(locale)
  const t        = await getTranslations({ locale, namespace: 'servicesPage' })
  // Built from the service pages. The list used to be a copy of its
  // own: six entries, "Print & Packaging" beside Packaging, an Art Direction
  // entry whose "Learn more" led to a 404, and no entry at all for
  // Rebranding, UI/UX, Motion or Strategy, which do have pages.
  const cluster  = t.raw('cluster') as Record<string, {
    title: string; tagline: string; metaDescription: string; deliverables: string[]
  }>
  const services = SERVICE_SLUGS.map((slug) => ({
    id:           slug,
    title:        cluster[slug].title,
    tagline:      cluster[slug].tagline,
    body:         cluster[slug].metaDescription,
    deliverables: cluster[slug].deliverables.slice(0, 6),
  }))
  const faqItems = questionsFor(await seoSettings(), 'services', locale) ?? generalFaq(locale)
  const crumbs = breadcrumbJsonLd([
    homeCrumb(locale, pick(locale, { en: 'Home', ru: 'Главная', uz: 'Bosh sahifa' })),
    { name: pick(locale, { en: 'Services', ru: 'Услуги', uz: 'Xizmatlar' }), url: `${process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.maze.uz'}${locale === 'en' ? '' : '/' + locale}/services` },
  ])
  const servicesLd = servicesJsonLd(
    services.map((s) => ({ id: s.id, name: s.title, description: s.body })),
    locale,
  )

  return (
    <div className="min-h-screen">
      <JsonLd
        data={[crumbs, servicesLd, ...(faqItems.length ? [faqJsonLd(faqItems.map((it) => ({ question: it.q, answer: it.a })), locale)] : [])]}
      />
      {/* The ten services by name, each a jump to its block: the page is
          long, and on a phone the last of them was ten screens down. */}
      <PageHeader label={t('heroLabel')} title={t('heroHeading')} sub={t('heroSub')}>
        <nav aria-label={t('heroLabel')} className="flex flex-wrap gap-2 mt-8 md:mt-10">
          {services.map(({ id, title }) => <a key={id} href={`#${id}`} className="chip">{title}</a>)}
        </nav>
      </PageHeader>

      {/* Services */}
      <div className="px-6 md:px-10">
        <div className="max-w-[1440px] mx-auto divide-y divide-maze-border">
          {services.map((service) => (
            <section
              key={service.id}
              id={service.id}
              className="scroll-mt-16 py-14 md:py-20 grid grid-cols-1 lg:grid-cols-12 gap-x-12 gap-y-9"
            >
              <div className="lg:col-span-6">
                <h2 className="display-md text-maze-cream mb-4">{service.title}</h2>
                <p className="text-lg md:text-xl font-medium leading-snug text-maze-cream mb-4 max-w-xl">{service.tagline}</p>
                <p className="body-lg text-maze-muted max-w-xl">{service.body}</p>
              </div>

              <div className="lg:col-span-5 lg:col-start-8">
                <h3 className="text-base font-semibold text-maze-cream mb-4">{t('whatYouGet')}</h3>
                <CheckList items={service.deliverables} />
                <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2">
                  <Link href={`/services/${service.id}`} className="btn btn-outline">
                    {t('learnMore')}<span className="sr-only">: {service.title}</span>
                    <Arrow className="btn-arrow" />
                  </Link>
                  <Link href={`/contact?service=${service.id}`} className="link-quiet">
                    {t('enquire')}<span className="sr-only">: {service.title}</span>
                  </Link>
                </div>
              </div>
            </section>
          ))}
        </div>
      </div>

      {/* Answers common questions, and earns the FAQPage rich result in Google. */}
      {faqItems.length > 0 && <QuestionsSection heading={t('faqHeading')} items={faqItems} />}

      {/* CTA */}
      <section className="px-6 md:px-10 py-20 md:py-28 border-t border-maze-border text-center">
        <h2 className="display-md text-maze-cream mb-5">{t('notSureHeading')}</h2>
        <p className="body-lg text-maze-muted max-w-md mx-auto mb-8">{t('notSureSub')}</p>
        <Link href="/contact" className="btn btn-primary">
          {t('notSureCta')}
          <Arrow direction="up-right" className="btn-arrow" />
        </Link>
      </section>
    </div>
  )
}
