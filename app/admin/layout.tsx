import type { Metadata, Viewport } from 'next'
import { Manrope } from 'next/font/google'
import { Toaster } from 'react-hot-toast'
import { AdminShell } from '@/components/admin/AdminShell'
import { KeyboardShortcuts } from '@/components/admin/KeyboardShortcuts'
import { AdminLangProvider } from '@/components/admin/lang'
import { adminLang } from '@/lib/admin/lang.server'
import { ADMIN_CSS, ADMIN_THEMES, ADMIN_THEME_SCRIPT } from '@/lib/admin/theme'

// The public pages are built once and kept; the panel is made for each request.
export const dynamic = 'force-dynamic'

/**
 * The panel is disallowed in robots.txt, but a Disallow only stops crawling —
 * a URL that leaks into a link or a browser extension can still be indexed
 * title-only. Without this, /admin/login inherited the root layout's
 * `index, follow` and actively invited that. Crawlers that ignore robots.txt
 * (several AI agents do) see the noindex; those that honour it never arrive.
 */
export const metadata: Metadata = {
  title: { absolute: 'MAZE Admin' },
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
}

// The bar of a phone's browser. It is written before the choice of theme is
// known, so it follows the light one; the switch is inside the page.
export const viewport: Viewport = {
  themeColor: ADMIN_THEMES.light.page,
}

/**
 * The site loads Manrope from 400 up. The large figures and the headings of
 * the panel are 200 and 300, so it has the whole weight axis, in one file.
 */
const thin = Manrope({ subsets: ['latin', 'cyrillic'], variable: '--font-admin', display: 'swap' })

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`adm ${thin.variable}`}>
      <style dangerouslySetInnerHTML={{ __html: ADMIN_CSS }} />
      <script dangerouslySetInnerHTML={{ __html: ADMIN_THEME_SCRIPT }} />
      <AdminLangProvider initial={adminLang()}>
        <AdminShell>{children}</AdminShell>
        <KeyboardShortcuts />
      </AdminLangProvider>
      <Toaster
        position="bottom-right"
        containerStyle={{ bottom: 'var(--toast-bottom, 16px)' }}
        toastOptions={{
          style: {
            background: 'rgb(var(--a-ink))',
            color: 'rgb(var(--a-page))',
            borderRadius: 14,
            fontFamily: 'var(--font-admin)',
            fontSize: 14,
          },
          success: { iconTheme: { primary: 'rgb(var(--a-green))', secondary: 'rgb(var(--a-ink))' } },
          error: { iconTheme: { primary: 'rgb(var(--a-red))', secondary: 'rgb(var(--a-ink))' } },
        }}
      />
    </div>
  )
}
