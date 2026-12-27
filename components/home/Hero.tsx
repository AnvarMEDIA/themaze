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
        {/* Lime ambient glow — top-right, very low opacity ~0.06 */}
        <div
          className="absolute -top-48 -right-48 w-[760px] h-[760px] rounded-full"
          style={{ background: 'radial-gradient(circle, rgba(255,255,255,0.06) 0%, transparent 65%)' }}
        />
        {/* Lime ambient glow — bottom-left, very low opacity ~0.06 */}
        <div
          className="absolute -bottom-32 -left-32 w-[560px] h-[560px] rounded-full"
          style={{ background: 'radial-gradient(circle, rgba(255,255,255,0.06) 0%, transparent 65%)' }}
        />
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

          <div className="flex items-center gap-4 shrink-0">
            {/* Ghost button */}
            <MagneticButton>
              <Link
                href="/portfolio"
                className="flex items-center gap-3 px-6 py-3.5 border border-maze-border rounded-full text-maze-cream label-sm active:scale-[0.97]"
                style={{
                  transition: 'color 200ms ease-out, border-color 200ms ease-out, transform 150ms ease-out',
                }}
                onMouseEnter={e => {
                  const el = e.currentTarget
                  el.style.color = 'rgb(var(--lime))'
                  el.style.borderColor = 'rgb(var(--lime))'
                }}
                onMouseLeave={e => {
                  const el = e.currentTarget
                  el.style.color = ''
                  el.style.borderColor = ''
                }}
              >
                {t('viewWork')}
                <span className="nudge-x inline-flex text-base">
                  <Arrow direction="right" />
                </span>
              </Link>
            </MagneticButton>

            {/* Lime CTA button */}
            <MagneticButton>
              <Link
                href="/brief"
                className="flex items-center gap-2 px-6 py-3.5 bg-maze-lime text-maze-ink rounded-full label-sm font-bold active:scale-[0.97]"
                style={{ transition: 'background-color 200ms ease-out, transform 150ms ease-out' }}
                onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'rgb(var(--accent-hover))' }}
                onMouseLeave={e => { e.currentTarget.style.backgroundColor = '' }}
              >
                {t('fillBrief')}
                <Arrow direction="up-right" className="text-sm" />
              </Link>
            </MagneticButton>
          </div>
        </div>
      </div>

      {/* ── Stats strip — border-top, 4 stats in a row ───────────── */}
      <HeroStats stats={stats} />

      {/* ── Scroll cue — vertical animated line, desktop only, right side ── */}
      <m.div
        className="absolute bottom-[calc(7rem+1px)] right-10 hidden lg:flex flex-col items-center gap-2"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.8, duration: 0.6 }}
        aria-hidden
      >
        <m.div
          className="w-px h-12 bg-maze-muted origin-top"
          animate={shouldReduce ? {} : { scaleY: [0, 1, 0] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
          style={shouldReduce ? { opacity: 0.4 } : {}}
        />
        <span className="label-sm text-maze-muted [writing-mode:vertical-rl] tracking-widest">
          {t('scroll')}
        </span>
      </m.div>

    </section>
  )
}
