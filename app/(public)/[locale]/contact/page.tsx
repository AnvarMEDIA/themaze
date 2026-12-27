import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { ContactForm } from '@/components/contact/ContactForm'
import { getSettings } from '@/lib/settings'
import { addressLine, companyOf } from '@/lib/company'
import { JsonLd } from '@/components/JsonLd'
import { breadcrumbJsonLd, contactPageJsonLd, homeCrumb } from '@/lib/jsonLd'
import { pageMeta, SITE_URL } from '@/lib/seo'
import { Reveal } from '@/components/ui/Reveal'
import { PageTitle } from '@/components/ui/PageTitle'
import { Arrow } from '@/components/ui/Arrow'
import { pick } from '@/lib/locale'

export const dynamic = 'force-dynamic'

interface Props {
  params: { locale: string }
  searchParams?: { service?: string | string[] }
}

export async function generateMetadata({ params: { locale } }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: 'contactPage' })
  return pageMeta({
    locale,
    path: 'contact',
    title: t('metaTitle'),
    description: t('metaDesc'),
  })
}


export default async function ContactPage({ params: { locale }, searchParams }: Props) {
  setRequestLocale(locale)
  const [t, settings] = await Promise.all([
    getTranslations({ locale, namespace: 'contactPage' }),
    getSettings(),
  ])

  const { email, phone, telegram, whatsapp, office, socials } = companyOf(settings)

  const info = [
    { key: 'emailLabel',    value: email,         href: `mailto:${email}` },
    { key: 'phoneLabel',    value: phone.text,    href: phone.href },
    { key: 'telegramLabel', value: telegram.text, href: telegram.href },
    // WhatsApp only when there is a number: no made-up fallback for a chat.
    ...(whatsapp ? [{ key: 'whatsappLabel', value: whatsapp.text, href: whatsapp.href }] : []),
    // The street, the map and the hours come together, once the office's
    // address is confirmed (lib/company.ts); until then only the city.
    { key: 'locationLabel', value: addressLine(locale), href: office?.mapUrl ?? null },
    ...(office?.hours ? [{ key: 'hoursLabel', value: pick(locale, office.hours.text), href: null }] : []),
  ]

  const crumbs = breadcrumbJsonLd([
    homeCrumb(locale, pick(locale, { en: 'Home', ru: 'Главная', uz: 'Bosh sahifa' })),
    { name: pick(locale, { en: 'Contact', ru: 'Контакты', uz: 'Aloqa' }), url: `${SITE_URL}${locale === 'en' ? '' : '/' + locale}/contact` },
  ])

  return (
    <div className="pt-28 min-h-screen">
      <JsonLd data={[crumbs, contactPageJsonLd(locale)]} />
      <div className="px-6 md:px-10 py-16 md:py-24 border-b border-maze-border">
        <div className="max-w-[1440px] mx-auto">
          <p className="label-sm text-maze-muted mb-6">{t('label')}</p>
          <PageTitle className="display-md text-maze-cream max-w-2xl">
            {t('heading')}
          </PageTitle>
        </div>
      </div>

      <div className="px-6 md:px-10 py-16 md:py-24">
        <div className="max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-2 gap-16 lg:gap-24">
          <div>
            {/* The page's first paragraph: visible at once, like its heading. */}
            <p className="rise-in body-lg text-maze-muted mb-10 max-w-md">{t('sub')}</p>

            {/* Contact methods — editorial divided list with sliding arrows */}
            <div className="border-t border-maze-border mb-12">
              {info.map((item, i) => {
                const num  = String(i + 1).padStart(2, '0')
                const body = (
                  <>
                    <div className="flex items-baseline gap-4 min-w-0">
                      <span className="label-sm text-maze-muted tabular-nums shrink-0">{num}</span>
                      <div className="min-w-0">
                        <p className="label-sm text-maze-muted mb-1">{t(item.key)}</p>
                        <span className="body-lg text-maze-cream break-words transition-colors [@media(hover:hover)_and_(pointer:fine)]:group-hover:text-maze-lime">
                          {item.value}
                        </span>
                      </div>
                    </div>
                    {item.href && (
                      <Arrow
                        direction="up-right"
                        className="text-lg text-maze-muted transition-transform duration-200 [@media(hover:hover)_and_(pointer:fine)]:group-hover:text-maze-lime [@media(hover:hover)_and_(pointer:fine)]:group-hover:translate-x-1 [@media(hover:hover)_and_(pointer:fine)]:group-hover:-translate-y-1"
                      />
                    )}
                  </>
                )
                return (
                  <Reveal key={item.key} delay={i * 0.06}>
                    {item.href ? (
                      <a
                        href={item.href}
                        target={item.href.startsWith('http') ? '_blank' : undefined}
                        rel="noopener noreferrer"
                        className="group flex items-center justify-between gap-6 py-5 border-b border-maze-border"
                      >
                        {body}
                      </a>
                    ) : (
                      <div className="flex items-center justify-between gap-6 py-5 border-b border-maze-border">
                        {body}
                      </div>
                    )}
                  </Reveal>
                )
              })}
            </div>

            <Reveal delay={0.1}>
              <p className="label-sm text-maze-muted mb-4">{t('followUs')}</p>
              <div className="flex flex-wrap gap-3">
                {socials.map((s) => (
                  <a
                    key={s.label}
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="label-sm px-4 py-2 border border-maze-border rounded-full text-maze-muted hover:border-maze-lime hover:text-maze-lime transition-all duration-200 active:scale-[0.97]"
                  >
                    {s.label}
                  </a>
                ))}
              </div>
            </Reveal>
          </div>

          <Reveal delay={0.12}>
            <ContactForm initialService={typeof searchParams?.service === 'string' ? searchParams.service : undefined} />
          </Reveal>
        </div>
      </div>
    </div>
  )
}
