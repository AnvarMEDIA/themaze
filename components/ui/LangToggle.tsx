'use client'

import { useLocale } from 'next-intl'
import { useRouter, usePathname } from '@/i18n/navigation'
import { useTransition } from 'react'
import { m } from 'framer-motion'
import { cn } from '@/lib/utils'
import { SITE_LOCALES, LANGUAGE_NAME, pick, type SiteLocale } from '@/lib/locale'

const EASE_OUT = [0.23, 1, 0.32, 1] as const

/**
 * The same page in another language. An article may not have one: its page
 * names the languages it does have (hreflang), and for the rest the way leads
 * to the articles in that language, or to the homepage while there are none.
 */
function sameIn(lang: SiteLocale, pathname: string, articles: readonly SiteLocale[]): string {
  if (!/^\/insights(\/|$)/.test(pathname) || pathname.endsWith('/preview')) return pathname
  if (!articles.includes(lang)) return '/'
  const here = document.querySelector(`link[rel="alternate"][hreflang="${lang}"]`)
  return pathname === '/insights' || here ? pathname : '/insights'
}

export function LangToggle({ articles = [] }: { articles?: readonly SiteLocale[] }) {
  const locale    = useLocale()
  const router    = useRouter()
  const pathname  = usePathname()
  const [pending, startTransition] = useTransition()

  const switchTo = (next: SiteLocale) => {
    if (next === locale || pending) return
    startTransition(() => {
      router.replace(sameIn(next, pathname, articles), { locale: next })
    })
  }

  return (
    <div
      role="group"
      aria-label={pick(locale, { en: 'Language', ru: 'Язык', uz: 'Til' })}
      className="relative flex items-center gap-0.5 p-0.5 rounded-full border border-maze-border bg-maze-black/40"
    >
      {SITE_LOCALES.map((lang) => {
        const isActive = locale === lang
        return (
          <button
            key={lang}
            onClick={() => switchTo(lang)}
            disabled={pending}
            aria-pressed={isActive}
            aria-label={LANGUAGE_NAME[lang]}
            lang={lang}
            className={cn(
              // 36px to look at; the invisible edge takes a finger to 44px.
              'relative z-10 h-9 px-2.5 sm:px-3 rounded-full text-xs font-semibold tracking-wide disabled:opacity-50',
              'before:absolute before:-inset-y-1 before:inset-x-0',
              'transition-[color,transform] duration-150 active:scale-[0.95]',
              isActive
                ? 'text-maze-ink'
                : 'text-maze-muted [@media(hover:hover)_and_(pointer:fine)]:hover:text-maze-cream'
            )}
          >
            {/* Sliding lime pill — shared layoutId animates between buttons */}
            {isActive && (
              <m.span
                layoutId="lang-pill"
                className="absolute inset-0 rounded-full bg-maze-lime"
                transition={{ duration: 0.22, ease: EASE_OUT }}
                style={{ zIndex: -1 }}
              />
            )}
            {lang.toUpperCase()}
          </button>
        )
      })}
    </div>
  )
}
