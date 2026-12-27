import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { ContactForm } from '@/components/contact/ContactForm'
import { getSettings } from '@/lib/settings'
import { telegramHref, telegramDisplay, whatsappDisplay, whatsappHref } from '@/lib/utils'
import { JsonLd } from '@/components/JsonLd'
import { breadcrumbJsonLd, contactPageJsonLd, homeCrumb } from '@/lib/jsonLd'
import { pageMeta } from '@/lib/seo'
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

  const email    = settings.email    || 'go@themaze.uz'
  const phone    = settings.phone    || '+998 99 999 99 99'
  const telegram = settings.telegram || '@mazestudio'
  const address  = settings.address  || 'Tashkent, Uzbekistan'

  // WhatsApp only when there is a number: no made-up fallback for a chat.
  const whatsapp = settings.whatsapp

  const info = [
    { key: 'emailLabel',    value: email,                      href: `mailto:${email}` },
    { key: 'phoneLabel',    value: phone,                      href: `tel:${phone.replace(/\s/g, '')}` },
    { key: 'telegramLabel', value: telegramDisplay(telegram),  href: telegramHref(telegram) },
    ...(whatsapp ? [{ key: 'whatsappLabel', value: whatsappDisplay(whatsapp), href: whatsappHref(whatsapp) }] : []),
    { key: 'locationLabel', value: address,                    href: null },
  ]

  const socials = [
    settings.instagram && { label: 'Instagram', href: settings.instagram },
    settings.behance   && { label: 'Behance',   href: settings.behance   },
    settings.linkedin  && { label: 'LinkedIn',  href: settings.linkedin  },
    settings.telegram  && { label: 'Telegram',  href: telegramHref(telegram) },
    settings.twitter   && { label: 'Twitter / X', href: settings.twitter },
  ].filter(Boolean) as { label: string; href: string }[]

  // Fallback if no settings configured
  const displaySocials = socials.length > 0 ? socials : [
    { label: 'Instagram', href: 'https://instagram.com/mazestudio' },
    { label: 'Behance',   href: 'https://behance.net/mazestudio' },
    { label: 'LinkedIn',  href: 'https://linkedin.com/company/mazestudio' },
  ]
  const crumbs = breadcrumbJsonLd([
    homeCrumb(locale, pick(locale, { en: 'Home', ru: 'Главная', uz: 'Bosh sahifa' })),
    { name: pick(locale, { en: 'Contact', ru: 'Контакты', uz: 'Aloqa' }), url: `${process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.maze.uz'}${locale === 'en' ? '' : '/' + locale}/contact` },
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
                {displaySocials.map((s) => (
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
