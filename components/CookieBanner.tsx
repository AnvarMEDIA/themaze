'use client'

import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { m, AnimatePresence } from 'framer-motion'
import { EVENT, readConsent, setConsent, type ConsentValue } from '@/lib/consent'

const EASE_OUT = [0.23, 1, 0.32, 1] as const

/**
 * Bottom-left consent banner. Renders only when no choice exists
 * (or the user explicitly reset their preference via "Cookie
 * settings" in the footer). Accepting / rejecting persists to
 * localStorage and emits a `maze:consent-change` event picked up by
 * the Analytics component.
 */
export function CookieBanner() {
  const t = useTranslations('cookieBanner')
  const [open, setOpen] = useState(false)

  useEffect(() => {
    setOpen(readConsent() === null)
    const onChange = (e: Event) => {
      const detail = (e as CustomEvent<ConsentValue | null>).detail
      setOpen(detail === null || detail === undefined)
    }
    window.addEventListener(EVENT, onChange)
    return () => window.removeEventListener(EVENT, onChange)
  }, [])

  const choose = (v: ConsentValue) => {
    setConsent(v)
    setOpen(false)
  }

  return (
    <AnimatePresence>
      {open && (
        <m.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0, transition: { duration: 0.3, ease: EASE_OUT } }}
          exit={{ opacity: 0, y: 8, transition: { duration: 0.15, ease: EASE_OUT } }}
          role="region"
          aria-label={t('title')}
          className="fixed bottom-3 left-3 right-3 sm:bottom-5 sm:left-5 sm:right-auto sm:max-w-md z-[60] bg-maze-black border border-maze-border rounded-2xl p-4 sm:p-5 shadow-[0_12px_40px_rgb(0_0_0/0.18)]"
        >
          <h2 className="text-base font-semibold text-maze-cream mb-1">{t('title')}</h2>
          <p className="text-sm text-maze-muted leading-relaxed mb-4">
            {t('body')}{' '}
            <Link href="/legal/cookies" className="text-maze-cream underline underline-offset-4 decoration-maze-border hover:decoration-maze-cream transition-[text-decoration-color]">
              {t('learnMore')}
            </Link>
          </p>
          {/* Side by side and the same size: saying no is as easy as saying yes. */}
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => choose('accepted')} className="btn btn-primary min-h-[44px] px-4">{t('accept')}</button>
            <button type="button" onClick={() => choose('rejected')} className="btn btn-outline min-h-[44px] px-4">{t('reject')}</button>
          </div>
        </m.div>
      )}
    </AnimatePresence>
  )
}
