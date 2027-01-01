import { useLocale, useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { Arrow } from '@/components/ui/Arrow'
import { Reveal } from '@/components/ui/Reveal'
import { quoted } from '@/lib/locale'

/**
 * The studio in two paragraphs, and what it believes in. The four numbers
 * that used to stand here are on the first screen, a scroll above, and on
 * the About page.
 */
export function AboutSection() {
  const t      = useTranslations('about')
  const locale = useLocale()

  return (
    <section className="px-6 md:px-10 py-20 md:py-28 border-t border-maze-border">
      <div className="max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-x-12 gap-y-14 items-end">
        <Reveal className="lg:col-span-7">
          <p className="label-sm text-maze-muted mb-4">{t('label')}</p>
          <h2 className="display-md text-maze-cream mb-7 max-w-[18ch]">{t('heading')}</h2>
          <div className="body-lg text-maze-muted max-w-xl space-y-5">
            <p>{t('body1')}</p>
            <p>{t('body2')}</p>
          </div>
          <Link href="/about" className="btn btn-outline mt-9">
            {t('cta')}
            <Arrow className="btn-arrow" />
          </Link>
        </Reveal>

        <Reveal delay={0.08} className="lg:col-span-5">
          <blockquote className="heading-lg text-maze-cream leading-snug border-t-2 border-maze-lime pt-7">
            {quoted(locale, t('quote'))}
          </blockquote>
        </Reveal>
      </div>
    </section>
  )
}
