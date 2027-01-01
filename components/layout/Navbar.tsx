'use client'

import { useEffect, useRef, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { Link, usePathname } from '@/i18n/navigation'
import { m, AnimatePresence, useReducedMotion, useScroll, useSpring } from 'framer-motion'
import { cn } from '@/lib/utils'
import type { Company } from '@/lib/company'
import type { SiteLocale } from '@/lib/locale'
import { LangToggle } from '@/components/ui/LangToggle'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import { Arrow } from '@/components/ui/Arrow'
import { AuroraFill, auroraStir } from '@/components/ui/AuroraFill'

const EASE_OUT = [0.23, 1, 0.32, 1] as const

// `company` carries the contacts from the admin settings, like the footer's and
// the contact page's; a copy typed in here had drifted to an address no longer
// used.
// `internship` is the intake switch in the admin: the link exists only while
// applications are open. `articles` are the languages that have an article to
// read: in the others the section does not exist.
export function Navbar({ company, internship = false, articles = [] }: {
  company: Company
  internship?: boolean
  articles?: SiteLocale[]
}) {
  const t             = useTranslations('nav')
  const locale        = useLocale() as SiteLocale
  const pathname      = usePathname()
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [hidden, setHidden]     = useState(false)
  const prevY         = useRef(0)
  const shouldReduce  = useReducedMotion()

  // Smoothed scroll progress 0..1 — drives the lime line at the bottom of the bar.
  const { scrollYProgress } = useScroll()
  const progressX = useSpring(scrollYProgress, { stiffness: 280, damping: 40, mass: 0.6 })

  const navLinks = [
    { href: '/portfolio', label: t('work') },
    { href: '/services',  label: t('services') },
    ...(articles.includes(locale) ? [{ href: '/insights', label: t('insights') }] : []),
    { href: '/about',     label: t('about') },
    ...(internship ? [{ href: '/internship', label: t('internship') }] : []),
    { href: '/contact',   label: t('contact') },
  ]

  const { phone, telegram, whatsapp, email } = company
  const contacts = [
    phone,
    telegram,
    ...(whatsapp ? [{ href: whatsapp.href, text: 'WhatsApp' }] : []),
    { href: `mailto:${email}`, text: email },
  ]

  // Match the deepest segment so /portfolio/[slug] still highlights "Work".
  const activeHref = [...navLinks]
    .sort((a, b) => b.href.length - a.href.length)
    .find((l) => pathname === l.href || pathname.startsWith(l.href + '/'))
    ?.href ?? null

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY
      setScrolled(y > 40)
      setHidden(y > prevY.current && y > 120)
      prevY.current = y
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Close menu on route change.
  useEffect(() => { setMenuOpen(false) }, [pathname])

  // While the menu is open the page under it neither scrolls nor takes the
  // keyboard: Tab goes round the menu and the header, not through a page
  // nobody can see.
  useEffect(() => {
    if (!menuOpen) return
    const behind = document.querySelectorAll('#main-content, footer')
    document.body.style.overflow = 'hidden'
    behind.forEach((el) => el.setAttribute('inert', ''))
    return () => {
      document.body.style.overflow = ''
      behind.forEach((el) => el.removeAttribute('inert'))
    }
  }, [menuOpen])

  // ESC closes the mobile menu (helpful for keyboard users on tablets).
  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])

  return (
    <>
      <m.header
        className={cn(
          'fixed top-0 left-0 right-0 z-50 transition-[padding,background-color,border-color,backdrop-filter] duration-300 ease-out',
          scrolled
            ? 'py-2.5 bg-maze-black/80 backdrop-blur-xl border-b border-maze-border'
            : 'py-5 md:py-6 border-b border-transparent'
        )}
        animate={{ y: hidden && !menuOpen ? '-100%' : '0%' }}
        transition={{ duration: shouldReduce ? 0 : 0.3, ease: EASE_OUT }}
        // Reached with Tab while it is scrolled away: it comes back.
        onFocusCapture={() => setHidden(false)}
      >
        <nav className="flex items-center justify-between px-6 md:px-10 max-w-[1440px] mx-auto">
          {/* Logo */}
          <Link
            href="/"
            aria-label={`MAZE Studio — ${t('home')}`}
            className="flex items-center group rounded -m-1 p-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-maze-lime"
          >
            <MazeLogo scrolled={scrolled} />
          </Link>

          {/* Desktop nav — animated active pill via layoutId */}
          <ul className="hidden lg:flex items-center gap-1">
            {navLinks.map((link) => {
              const active = activeHref === link.href
              return (
                <li key={link.href} className="relative">
                  <Link
                    href={link.href}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      // Narrower below 1280px: from 1024px up the whole menu shares one row
                      // with the logo and the buttons, and a label must never break in two.
                      'relative inline-block px-2.5 xl:px-3.5 py-2 rounded-full text-sm font-medium tracking-wide whitespace-nowrap',
                      'transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-maze-lime',
                      active
                        ? 'text-maze-cream'
                        : 'text-maze-muted [@media(hover:hover)_and_(pointer:fine)]:hover:text-maze-cream'
                    )}
                  >
                    {active && (
                      <m.span
                        layoutId="nav-pill"
                        className="absolute inset-0 rounded-full border border-maze-border bg-maze-cream/[0.06]"
                        transition={{ duration: 0.32, ease: EASE_OUT }}
                        style={{ zIndex: -1 }}
                        aria-hidden="true"
                      />
                    )}
                    {link.label}
                  </Link>
                </li>
              )
            })}
          </ul>

          {/* Right side: theme + lang toggles + CTA + hamburger. On a phone
              the header has no room for the theme switch; it sits in the menu. */}
          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle className="hidden sm:grid" />
            <LangToggle articles={articles} />

            {/* The one coloured thing in the header: a gradient that flows
                (.aurora-btn in globals.css), a little faster under the
                pointer. */}
            <Link
              href="/contact"
              data-cursor="light"
              {...auroraStir}
              className={cn(
                'aurora-btn hidden lg:inline-flex group/cta items-center gap-2 px-5 py-2.5 rounded-full',
                'text-sm font-semibold tracking-wide whitespace-nowrap',
                'transition-transform duration-150 ease-out',
                'focus:outline-none focus-visible:ring-2 focus-visible:ring-maze-cream focus-visible:ring-offset-2 focus-visible:ring-offset-maze-black',
              )}
            >
              <AuroraFill />
              <span>{t('startProject')}</span>
              <svg
                width="10"
                height="10"
                viewBox="0 0 10 10"
                fill="none"
                aria-hidden="true"
                className="transition-transform duration-200 ease-out group-hover/cta:translate-x-0.5 group-hover/cta:-translate-y-0.5"
              >
                <path d="M1 9L9 1M9 1H3M9 1V7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
              </svg>
            </Link>

            {/* Hamburger */}
            <button
              type="button"
              onClick={() => setMenuOpen(!menuOpen)}
              className="lg:hidden w-11 h-11 -mr-2.5 flex flex-col items-center justify-center gap-1.5 rounded-full transition-transform duration-150 ease-out active:scale-[0.94] focus:outline-none focus-visible:ring-2 focus-visible:ring-maze-lime"
              aria-label={menuOpen ? t('menuClose') : t('menuOpen')}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
            >
              <m.span
                animate={menuOpen ? { rotate: 45, y: 7.5 } : { rotate: 0, y: 0 }}
                transition={{ duration: 0.2, ease: EASE_OUT }}
                className="block w-6 h-[1.5px] bg-maze-cream origin-center"
              />
              <m.span
                animate={{ opacity: menuOpen ? 0 : 1 }}
                transition={{ duration: 0.15, ease: EASE_OUT }}
                className="block w-6 h-[1.5px] bg-maze-cream"
              />
              <m.span
                animate={menuOpen ? { rotate: -45, y: -7.5 } : { rotate: 0, y: 0 }}
                transition={{ duration: 0.2, ease: EASE_OUT }}
                className="block w-6 h-[1.5px] bg-maze-cream origin-center"
              />
            </button>
          </div>
        </nav>

        {/* Scroll progress — only visible while header is in "scrolled" state */}
        <m.div
          className="absolute bottom-0 left-0 right-0 h-px bg-maze-lime origin-left transition-opacity duration-300"
          style={{ scaleX: progressX, opacity: scrolled ? 1 : 0 }}
          aria-hidden="true"
        />
      </m.header>

      {/* Mobile Menu */}
      <AnimatePresence>
        {menuOpen && (
          <m.div
            initial={shouldReduce ? { opacity: 0 } : { opacity: 0, clipPath: 'inset(0 0 100% 0)' }}
            animate={shouldReduce ? { opacity: 1 } : { opacity: 1, clipPath: 'inset(0 0 0% 0)' }}
            // In a touch slower, out at once.
            exit={{ opacity: 0, transition: { duration: 0.15, ease: EASE_OUT } }}
            transition={{ duration: 0.3, ease: EASE_OUT }}
            id="mobile-menu"
            role="dialog"
            aria-modal="true"
            aria-label={t('menu')}
            className="fixed inset-0 z-40 bg-maze-black flex flex-col justify-between gap-6 px-6 md:px-10 pt-24 pb-6 overflow-y-auto overscroll-contain"
          >
            <ul>
              {navLinks.map((link, i) => {
                const active = activeHref === link.href
                return (
                  <m.li
                    key={link.href}
                    initial={{ opacity: 0, transform: `translateY(${shouldReduce ? 0 : 12}px)` }}
                    animate={{ opacity: 1, transform: 'translateY(0px)' }}
                    transition={{ delay: 0.05 + i * 0.04, duration: 0.3, ease: EASE_OUT }}
                  >
                    <Link
                      href={link.href}
                      aria-current={active ? 'page' : undefined}
                      className="flex items-center justify-between gap-5 py-2.5 text-maze-cream transition-transform duration-150 ease-out active:scale-[0.98] origin-left"
                    >
                      <span className={cn(
                        // Smaller on a short screen, so the button below stays in sight.
                        'text-[clamp(1.75rem,min(11vw,5.2svh),3.25rem)] font-bold leading-none tracking-tight',
                        active && 'underline decoration-[3px] underline-offset-[10px]',
                      )}>
                        {link.label}
                      </span>
                      <Arrow className="text-2xl text-maze-muted shrink-0" />
                    </Link>
                  </m.li>
                )
              })}
            </ul>

            <m.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2, duration: 0.25, ease: EASE_OUT }}
              className="pt-5 border-t border-maze-border"
            >
              {/* A phone in the hand: a call or a chat is one tap from here. */}
              <p className="text-sm text-maze-muted">{t('getInTouch')}</p>
              <ul className="grid grid-cols-2 gap-x-4 mb-3">
                {contacts.map((c) => (
                  <li key={c.href} className="max-[374px]:col-span-2 min-w-0">
                    <a
                      href={c.href}
                      {...(c.href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                      className="flex items-center min-h-[44px] text-base sm:text-lg font-semibold text-maze-cream break-words"
                    >
                      {c.text}
                    </a>
                  </li>
                ))}
              </ul>
              {/* Phones only: from sm up the switch is in the header, which
                  stays above the open menu. */}
              <div className="sm:hidden flex flex-wrap items-center justify-between gap-x-4 gap-y-2 mb-4">
                <p className="text-sm text-maze-muted">{t('theme')}</p>
                <ThemeToggle labels />
              </div>
              <Link
                href="/contact"
                data-cursor="light"
                className="aurora-btn flex sm:inline-flex items-center justify-center gap-3 px-8 min-h-[52px] font-semibold rounded-full text-lg transition-transform duration-150 ease-out"
              >
                <AuroraFill />
                {t('startProject')}
                <Arrow direction="up-right" className="btn-arrow" />
              </Link>
            </m.div>
          </m.div>
        )}
      </AnimatePresence>
    </>
  )
}

function MazeLogo({ scrolled }: { scrolled: boolean }) {
  return (
    <div
      className={cn(
        'logo-ink relative transition-[height,width] duration-300 ease-out',
        // A phone 320px wide has to fit the three languages and the menu beside it.
        scrolled ? 'h-9 w-[92px]' : 'h-11 w-[115px] sm:h-[52px] sm:w-[136px]',
      )}
    >
      {/* SVG kept as <img> so the optimiser doesn't rasterise the vector. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="https://1jorjbbfajvf5rug.public.blob.vercel-storage.com/maze_logo.svg"
        alt="MAZE Studio"
        width={136}
        height={52}
        className="h-full w-auto object-contain"
        loading="eager"
        decoding="async"
      />
    </div>
  )
}
