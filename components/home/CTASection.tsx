'use client'

import { useRef } from 'react'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { m, useInView, useReducedMotion } from 'framer-motion'
import { MagneticButton } from '@/components/ui/MagneticButton'
import { Arrow } from '@/components/ui/Arrow'

// Strong ease-out curve (Emil Kowalski)
const EASE_OUT = [0.23, 1, 0.32, 1] as const
// Expressive ease for headline reveal
const EASE_EXPRESSIVE = [0.19, 1, 0.22, 1] as const

// `email` comes from the admin settings, like the footer's and the contact
// page's; the copy in the message files had drifted to an old address.
export function CTASection({ email }: { email: string }) {
  const t            = useTranslations('cta')
  const ref          = useRef<HTMLElement>(null)
  const inView       = useInView(ref, { once: true, margin: '-10% 0px' })
  const shouldReduce = useReducedMotion()

  return (
    <section
      ref={ref}
      className="px-6 md:px-10 py-24 md:py-36 border-t border-maze-border relative overflow-hidden"
    >
      {/* ── Centered content ─────────────────────────────────────── */}
      <div className="max-w-[1440px] mx-auto text-center relative z-10">

        {/* Label — "Ready to start?" */}
        <m.p
          initial={{ opacity: 0, y: 10 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.5, ease: EASE_OUT }}
          className="label-sm text-maze-muted mb-8"
        >
          {t('label')}
        </m.p>

        {/* One heading in two lines: two <h2> used to cut the sentence in half. */}
        <h2 className="mb-8">
        <span className="reveal-mask block mb-2">
          <m.span
            initial={shouldReduce ? { opacity: 0 } : { y: '135%' }}
            animate={inView ? { opacity: 1, y: '0%' } : {}}
            transition={{ duration: 1, ease: EASE_EXPRESSIVE }}
            className="display-lg text-maze-cream block"
          >
            {t('line1')}
          </m.span>
        </span>
        {' '}
        <span className="reveal-mask block">
          <m.span
            initial={shouldReduce ? { opacity: 0 } : { y: '135%' }}
            animate={inView ? { opacity: 1, y: '0%' } : {}}
            transition={{ delay: 0.08, duration: 1, ease: EASE_EXPRESSIVE }}
            className="display-lg text-maze-lime block"
          >
            {t('line2')}
          </m.span>
        </span>
        </h2>

        {/* Short subtitle */}
        <m.p
          initial={shouldReduce ? { opacity: 0 } : { opacity: 0, y: 20 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ delay: 0.3, duration: 0.7, ease: EASE_OUT }}
          className="body-lg text-maze-muted max-w-md mx-auto mb-12"
        >
          {t('sub')}
        </m.p>

        {/* CTA buttons — primary (lime) + secondary (border + email) */}
        <m.div
          initial={shouldReduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ delay: 0.45, duration: 0.6, ease: EASE_OUT }}
          className="flex flex-col sm:flex-row items-center justify-center gap-3"
        >
          <MagneticButton>
            <Link href="/contact" className="btn btn-primary">
              {t('button')}
              <Arrow direction="up-right" className="btn-arrow" />
            </Link>
          </MagneticButton>
          <MagneticButton>
            <a href={`mailto:${email}`} className="btn btn-outline">{email}</a>
          </MagneticButton>
        </m.div>
      </div>
    </section>
  )
}
