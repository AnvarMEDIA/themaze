import { NextIntlClientProvider } from 'next-intl'
import { getMessages, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { routing } from '@/i18n/routing'
import { Navbar }       from '@/components/layout/Navbar'
import { Footer }       from '@/components/layout/Footer'
import { CustomCursor } from '@/components/layout/CustomCursor'
import { SmoothScroll } from '@/components/layout/SmoothScroll'
import { JsonLd }            from '@/components/JsonLd'
import { Analytics }         from '@/components/Analytics'
import { CookieBanner }      from '@/components/CookieBanner'
import { PageviewTracker }   from '@/components/PageviewTracker'
import { ContactClickTracker } from '@/components/ContactClickTracker'
import { SecondaryGoogleTagManager } from '@/components/GoogleTagManager'
import { NoScriptStyles }    from '@/components/NoScriptStyles'
import { DocumentLang }      from '@/components/layout/DocumentLang'
import { MotionProvider } from '@/components/motion/MotionProvider'
import { SiteToaster } from '@/components/ui/SiteToaster'
import { clientMessages } from '@/lib/clientMessages'
import { getSettings }  from '@/lib/settings'
import { companyOf } from '@/lib/company'
import { getInternshipSettings } from '@/lib/internshipStore'
import { organizationJsonLd, websiteJsonLd, localBusinessJsonLd } from '@/lib/jsonLd'

interface Props {
  children: React.ReactNode
  params: { locale: string }
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }))
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = params

  if (!(routing.locales as readonly string[]).includes(locale)) {
    notFound()
  }

  setRequestLocale(locale)

  const [messages, settings, internship] = await Promise.all([
    getMessages(), getSettings(), getInternshipSettings(),
  ])
  const company = companyOf(settings)

  return (
    <NextIntlClientProvider messages={clientMessages(messages)} locale={locale}>
      {/* First, so a browser without scripts has these rules before it
          draws any of the content they are about. */}
      <NoScriptStyles />
      <DocumentLang locale={locale} />
      <JsonLd id="ld-organization"   data={organizationJsonLd(settings)} />
      <JsonLd id="ld-localbusiness"  data={localBusinessJsonLd(settings)} />
      <JsonLd id="ld-website"        data={websiteJsonLd()} />
      <MotionProvider>
        <SmoothScroll>
          <div className="noise">
            <a
              href="#main-content"
              className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:px-4 focus:py-2 focus:bg-maze-lime focus:text-maze-ink focus:font-bold focus:rounded-lg"
            >
              Skip to main content
            </a>
            <CustomCursor />
            <Navbar email={company.email} internship={internship.open} />
            <main id="main-content">{children}</main>
            <Footer company={company} internship={internship.open} />
          </div>
        </SmoothScroll>
        <CookieBanner />
      </MotionProvider>
      <Analytics />
      <PageviewTracker />
      <ContactClickTracker />
      <SecondaryGoogleTagManager />
      <SiteToaster />
    </NextIntlClientProvider>
  )
}
