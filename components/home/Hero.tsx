'use client'

import { useState, useEffect } from 'react'
import type { CSSProperties } from 'react'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { m, AnimatePresence, useReducedMotion } from 'framer-motion'
import { MagneticButton } from '@/components/ui/MagneticButton'
import { Arrow } from '@/components/ui/Arrow'
import { HeroStats } from './HeroStats'
import { HeroDots } from './HeroDots'
import type { LocalStat } from '@/lib/homeStats'

// Strong ease-out curve (Emil Kowalski)
const EASE_OUT = [0.23, 1, 0.32, 1] as const

/** `stats`: the numbers under the first screen, edited in the admin (lib/homeStats.ts). */
export function Hero({ stats }: { stats: LocalStat[] }) {
  const t            = useTranslations('hero')
  const words        = t.raw('words') as string[]
  const shouldReduce = useReducedMotion()
  const [wordIndex, setWordIndex] = useState(0)

  useEffect(() => {
    const id = setInterval(() => setWordIndex(i => (i + 1) % words.length), 2500)
    return () => clearInterval(id)
  }, [words.length])

  // The entrance is CSS (.rise-in in app/globals.css): the heading and the
  // first paragraph are visible in the HTML as it arrives and only settle
  // into place, one after another. `at` is the element's place in the
  // stagger, in ms.
  const rise = (at: number) => ({ '--rise-delay': `${at}ms` }) as CSSProperties

  return (
    <section className="relative min-h-screen flex flex-col overflow-hidden">

      {/* ── Background ───────────────────────────────────────────── */}
      <div aria-hidden className="absolute inset-0 pointer-events-none select-none">
        {/* Dot grid, masked radially to fade at the edges. It swells under
            the mouse and ripples on a click or a tap (HeroDots). */}
        <HeroDots />
      </div>

      {/* ── Main content ─────────────────────────────────────────── */}
      {/* relative: positioned, so it paints over the background layer above
          it in the source, the dots included, and not under it. */}
      <div className="relative flex-1 flex flex-col justify-center px-6 md:px-10 pt-28 pb-10 max-w-[1440px] mx-auto w-full">

        {/* Headline. One <h1>: what the studio is, in small type, and the
            slogan under it — "Branding agency in Tashkent. We build bold
            brands". Search engines and assistants read all of it as the
            page's heading. Spans, not divs: an <h1> holds phrasing content.
            The spaces between the parts keep the words apart in its text; in
            the layout they collapse, so nothing moves. */}
        <h1 className="mb-10 space-y-1">
          <span
            style={rise(0)}
            className="rise-in block pb-4 md:pb-6 text-sm md:text-lg font-semibold leading-snug text-maze-muted"
          >
            {t('kicker')}
          </span>
          {' '}
          {/* Line 1 — full row */}
          <span
            style={rise(50)}
            className="rise-in block display-lg font-black text-maze-cream leading-none"
          >
            {t('line1')}
          </span>
          {' '}
          {/* Line 2 + rotating lime word */}
          <span
            style={rise(100)}
            className="rise-in flex flex-wrap items-baseline gap-x-4 gap-y-0"
          >
            <span className="display-lg font-black text-maze-cream leading-none">
              {t('line2')}
            </span>
            {' '}
            {/* Rotating word slot — y-slide + opacity via AnimatePresence
                mode="wait". initial={false}: the first word is simply there,
                part of the heading; only the ones that replace it slide in. */}
            <span className="word-slot reveal-mask">
              {/* The slot is as wide as the longest of the words, so changing
                  one never re-wraps the line and pushes the page down. The
                  others are drawn invisibly by CSS (.word-slot in
                  app/globals.css), not as text: the heading reads one word. */}
              {words.map((word) => (
                <span key={word} data-word={word} aria-hidden="true" className="display-lg font-black leading-none" />
              ))}
              <AnimatePresence mode="wait" initial={false}>
                <m.span
                  key={wordIndex}
                  initial={
                    shouldReduce
                      ? { opacity: 0 }
                      : { opacity: 0, y: '60%' }
                  }
                  animate={{ opacity: 1, y: '0%' }}
                  exit={
                    shouldReduce
                      ? { opacity: 0 }
                      : { opacity: 0, y: '-40%' }
                  }
                  transition={{ duration: 0.38, ease: EASE_OUT }}
                  className="display-lg font-black text-maze-lime inline-block leading-none"
                >
                  {words[wordIndex]}
                </m.span>
              </AnimatePresence>
            </span>
          </span>
        </h1>

        {/* Subtitle (left-aligned) + CTAs (right-aligned) */}
        <div
          style={rise(160)}
          className="rise-in flex flex-col lg:flex-row lg:items-end justify-between gap-8"
        >
          <p className="body-lg text-maze-muted max-w-xl leading-relaxed">
            {t('subtitle')}
          </p>

          {/* Side by side, or one under the other where both don't fit. */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <MagneticButton className="grow sm:grow-0">
              <Link href="/brief" className="btn btn-primary w-full">
                {t('fillBrief')}
                <Arrow direction="up-right" className="btn-arrow" />
              </Link>
            </MagneticButton>
            <MagneticButton className="grow sm:grow-0">
              <Link href="/portfolio" className="btn btn-outline w-full">
                {t('viewWork')}
                <Arrow className="btn-arrow" />
              </Link>
            </MagneticButton>
          </div>
        </div>
      </div>

      {/* ── Stats strip — border-top, 4 stats in a row ───────────── */}
      <HeroStats stats={stats} />
    </section>
  )
}
