import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { Arrow } from '@/components/ui/Arrow'
import { Reveal } from '@/components/ui/Reveal'
import { SectionHead } from '@/components/ui/SectionHead'

/**
 * The studio's services as a list. The whole row is the link, and what the
 * service is stands beside its name: it used to open on hover only, which a
 * phone does not have, and only a 40px arrow could be pressed.
 */
export function ServicesSection() {
  const t  = useTranslations('services')
  // Names come from the service pages, so this list and those pages can't
  // disagree: it used to show "Print & Packaging" beside Packaging and an
  // Art Direction service that has no page.
  const tc = useTranslations('servicesPage.cluster')
  const items = t.raw('items') as { slug: string; description: string }[]

  return (
    <section className="px-6 md:px-10 py-20 md:py-28 border-t border-maze-border">
      <div className="max-w-[1440px] mx-auto">
        <SectionHead title={t('heading')} />

        <ul className="border-t border-maze-border">
          {items.map(({ slug, description }, i) => (
            <Reveal as="li" key={slug} delay={Math.min(i, 4) * 0.04} y={12} className="border-b border-maze-border">
              <Link
                href={`/services/${slug}`}
                className="group grid grid-cols-[1fr_auto] md:grid-cols-[3rem_5fr_6fr_auto] items-center gap-x-5 md:gap-x-8 gap-y-2 py-5 md:py-6 transition-transform duration-150 ease-out active:scale-[0.99]"
              >
                <span className="hidden md:block label-sm text-maze-muted tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                <h3 className="heading-lg text-maze-cream">{tc(`${slug}.title`)}</h3>
                <p className="text-maze-muted leading-relaxed row-start-2 col-start-1 md:row-start-auto md:col-start-auto">{description}</p>
                <span className="row-span-2 md:row-span-1 col-start-2 row-start-1 md:col-start-auto md:row-start-auto w-11 h-11 rounded-full border border-maze-border text-maze-muted flex items-center justify-center transition-colors duration-200 group-hover:bg-maze-lime group-hover:border-maze-lime group-hover:text-maze-ink">
                  <Arrow className="text-base" />
                </span>
              </Link>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  )
}
