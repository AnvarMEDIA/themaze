import type { Viewport } from 'next'
import { getLocale } from 'next-intl/server'
import { ThemeProvider } from 'next-themes'
import { GoogleTagManager, GoogleTagManagerNoScript } from '@/components/GoogleTagManager'
import { BodyCode, HeadCode } from '@/components/SiteCode'
import { manrope, spaceMono } from '@/lib/fonts'
import { seoSettings } from '@/lib/published'

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // The light page's background: light is the default theme. The theme
  // switch moves this to the dark one for a visitor who chose dark.
  themeColor: '#FFFFFF',
}

/**
 * The document of the public site. The locale layout adds Navbar/Footer/animations.
 *
 * `lang` is read here rather than hard-coded because this is the only place
 * the site's `<html>` tag exists, and every Russian page was serving `lang="en"`:
 * thirty-nine pages telling a screen reader to pronounce Russian with English
 * phonetics, and telling every parser that the Cyrillic on the page is
 * English. The hreflang links and og:locale were already right — this was the
 * one signal that disagreed with them.
 *
 * `getLocale()` does not cost the static rendering: the locale pages still
 * prerender (verified in the build output), because next-intl resolves it
 * from the segment that `generateStaticParams` already enumerates.
 */
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [locale, { code }] = await Promise.all([getLocale(), seoSettings()])
  return (
    <html
      lang={locale}
      suppressHydrationWarning
      // `light` is the default theme, written here by the server so that
      // every `.light …` rule already holds in the HTML as it arrives (and
      // with scripts off). For a visitor who chose dark, next-themes' inline
      // script swaps the class before the first paint; that swap is why the
      // hydration warning is suppressed.
      className={`${manrope.variable} ${spaceMono.variable} light`}
    >
      <head>
        <HeadCode code={code} />
      </head>
      <body>
        <BodyCode code={code} place="bodyStart" />
        {/* Google Tag Manager (noscript): at the top of <body>, as Google's
            install instructions ask. */}
        <GoogleTagManagerNoScript />
        <ThemeProvider
          attribute="class"
          // Light on arrival. A visitor's own choice, made with the switch
          // in the header, is kept in localStorage and wins over this.
          defaultTheme="light"
          enableSystem={false}
          disableTransitionOnChange={false}
        >
          {children}
        </ThemeProvider>
        {/* Google Tag Manager loader (after the page has loaded). Yandex.Metrika
            & Vercel Analytics are still loaded by <Analytics /> in
            app/(public)/[locale]/layout.tsx — only after consent. */}
        <GoogleTagManager />
        <BodyCode code={code} place="bodyEnd" />
      </body>
    </html>
  )
}
