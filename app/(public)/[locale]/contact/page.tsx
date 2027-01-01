import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { ContactForm } from '@/components/contact/ContactForm'
import { siteSettings } from '@/lib/published'
import { addressLine, companyOf } from '@/lib/company'
import { JsonLd } from '@/components/JsonLd'
import { breadcrumbJsonLd, contactPageJsonLd, homeCrumb } from '@/lib/jsonLd'
import { SITE_URL } from '@/lib/seo'
import { pageMeta } from '@/lib/pageMeta'
import { PageQuestions } from '@/components/PageQuestions'
import { Reveal } from '@/components/ui/Reveal'
import { PageHeader } from '@/components/ui/PageHeader'
import { Arrow } from '@/components/ui/Arrow'
import { pick } from '@/lib/locale'

interface Props {
  params: { locale: string }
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


export default async function ContactPage({ params: { locale } }: Props) {
  setRequestLocale(locale)
  const [t, settings] = await Promise.all([
    getTranslations({ locale, namespace: 'contactPage' }),
    siteSettings(),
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
    <div className="min-h-screen">
      <JsonLd data={[crumbs, contactPageJsonLd(locale)]} />
      <PageHeader label={t('label')} title={t('heading')} sub={t('sub')} />

      <div className="px-6 md:px-10 py-14 md:py-20">
        <div className="max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-2 gap-14 lg:gap-24">
          <div>
            <div className="border-t border-maze-border mb-10">
              {info.map((item) => {
                const body = (
                  <>
                    <div className="min-w-0">
                      <p className="text-sm text-maze-muted mb-0.5">{t(item.key)}</p>
                      <span className="text-lg md:text-xl font-semibold text-maze-cream break-words">{item.value}</span>
                    </div>
                    {item.href && (
                      <Arrow
                        direction="up-right"
                        className="text-lg text-maze-muted transition-[transform,color] duration-200 ease-out group-hover:text-maze-cream group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      />
                    )}
                  </>
                )
                return (
                  // What people come here for: there at once, not revealed by a script.
                  <div key={item.key}>
                    {item.href ? (
                      <a
                        href={item.href}
                        target={item.href.startsWith('http') ? '_blank' : undefined}
                        rel="noopener noreferrer"
                        className="group flex items-center justify-between gap-6 py-4 border-b border-maze-border transition-transform duration-150 ease-out active:scale-[0.99]"
                      >
                        {body}
                      </a>
                    ) : (
                      <div className="flex items-center justify-between gap-6 py-4 border-b border-maze-border">
                        {body}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            <Reveal>
              <p className="text-sm text-maze-muted mb-3">{t('followUs')}</p>
              <div className="flex flex-wrap gap-2">
                {socials.map((s) => (
                  <a
                    key={s.label}
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="chip"
                  >
                    {s.label}
                  </a>
                ))}
              </div>
            </Reveal>
          </div>

          <Reveal delay={0.12}>
            <ContactForm serviceFromAddress />
          </Reveal>
        </div>
      </div>

      <PageQuestions path="contact" locale={locale} />
    </div>
  )
}
