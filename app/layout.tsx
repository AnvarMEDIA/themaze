import type { Metadata } from 'next'
import { siteSettings } from '@/lib/published'
import './globals.css'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.maze.uz'

export async function generateMetadata(): Promise<Metadata> {
  const settings = await siteSettings().catch(() => null)
  const customFavicon = settings?.favicon?.trim()

  // Cache-bust using the uploaded filename so browsers refetch when the admin
  // replaces the favicon. Fallback to Date.now() for external URLs.
  const version = customFavicon
    ? customFavicon.split('/').pop()?.split('?')[0] ?? Date.now()
    : null

  const icons: Metadata['icons'] = customFavicon
    ? {
        icon:  [{ url: `/api/favicon?v=${version}`, type: 'image/x-icon' }],
        apple: `/api/favicon?v=${version}`,
      }
    : {
        icon: [
          { url: '/favicon.ico' },
          { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
          { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
        ],
        apple: '/apple-touch-icon.png',
      }

  return { ...baseMetadata, icons }
}

const baseMetadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Branding Agency in Tashkent | MAZE Studio',
    template: '%s | MAZE Studio',
  },
  description:
    'MAZE Studio is a branding agency in Tashkent, Uzbekistan — brand identities, digital experiences and design systems for ambitious companies.',
  keywords: [
    // English — brand & service keywords
    'branding studio Tashkent',
    'branding agency Uzbekistan',
    'brand identity design Tashkent',
    'logo design Uzbekistan',
    'graphic design Tashkent',
    'visual identity design',
    'brand strategy Central Asia',
    'naming agency Tashkent',
    'packaging design Uzbekistan',
    'UI UX design Tashkent',
    'motion design studio',
    'brand book design',
    'creative agency Tashkent',
    'design studio Uzbekistan',
    'MAZE Studio',
    'MAZE branding',
    // Russian — brand & service keywords
    'брендинг студия Ташкент',
    'брендинговое агентство Узбекистан',
    'фирменный стиль Ташкент',
    'разработка логотипа Ташкент',
    'дизайн агентство Узбекистан',
    'айдентика Ташкент',
    'нейминг бренда',
    'упаковка дизайн',
    'визуальная идентичность',
    'брендбук разработка',
    'дизайн студия Центральная Азия',
    'стратегия бренда',
  ],
  authors: [{ name: 'MAZE Studio', url: SITE_URL }],
  creator: 'MAZE Studio',
  publisher: 'MAZE Studio',
  openGraph: {
    type: 'website',
    locale: 'en_US',
    alternateLocale: ['ru_RU'],
    // NOTE: intentionally NO `url`. Public pages build their own complete
    // openGraph via `pageMeta`; anything that doesn't (admin, error, 404) is
    // noindex, and inheriting the homepage URL here made every one of them
    // announce the homepage as the target of a share.
    siteName: 'MAZE Studio',
    title: 'MAZE Studio — Branding Agency in Tashkent',
    description: 'Branding agency based in Tashkent, Uzbekistan.',
    // og:image is supplied by the generated app/(public)/[locale]/opengraph-image.tsx
    // (a real, branded 1200×630). No static /og-image.jpg to 404.
  },
  twitter: {
    card: 'summary_large_image',
    title: 'MAZE Studio — Branding Agency in Tashkent',
    description: 'Branding agency based in Tashkent, Uzbekistan.',
    // twitter:image falls back to the generated og:image.
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-video-preview': -1, 'max-image-preview': 'large', 'max-snippet': -1 },
  },
  verification: {
    yandex: '90dee1899184f344',
    other: {
      // Bing Webmaster Tools
      'msvalidate.01': '67159B4339466FBE68D55F6898C22872',
    },
  },
  manifest: '/site.webmanifest',
  // NOTE: intentionally NO `canonical` or `languages` here. A canonical set
  // on the root layout is inherited by every page that doesn't override it
  // (e.g. a not-found route whose generateMetadata returns `{}`), which makes
  // those URLs falsely declare the homepage as their canonical — Google then
  // reports "Duplicate without user-selected canonical". Each public page sets
  // its own self-referential canonical + hreflang via `localizedAlternates`.
  // Pages that set nothing correctly emit no canonical and self-canonicalize.
  alternates: {
    types: {
      // The plain-text version of the site, for agents that look for one.
      // /llms.txt was already served and named in robots.txt; this is the
      // other place a crawler looks — the page it is already parsing.
      'text/plain': `${SITE_URL}/llms.txt`,
    },
  },
}

/**
 * Nothing but what the whole address shares: the styles and the metadata a
 * page starts from. The `<html>` is written one level down, because there are
 * two documents here and they must not mix: the site (app/(public)/layout.tsx),
 * with its tags, counters and the code put into it in the panel, and the panel
 * (app/login/layout.tsx), which has the books in it and none of those.
 *
 * Going from one to the other has to be a full page load, a plain <a> or a new
 * tab: a soft navigation would keep this layout and swap the document inside.
 */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return children
}
