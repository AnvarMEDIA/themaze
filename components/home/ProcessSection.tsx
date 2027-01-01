import { useTranslations } from 'next-intl'
import { Reveal } from '@/components/ui/Reveal'
import { SectionHead } from '@/components/ui/SectionHead'

/** How a project goes, in four steps. */
export function ProcessSection() {
  const t     = useTranslations('process')
  const steps = t.raw('steps') as { title: string; body: string }[]

  return (
    <section className="px-6 md:px-10 py-20 md:py-28 border-t border-maze-border bg-maze-dark">
      <div className="max-w-[1440px] mx-auto">
        <SectionHead title={t('heading')}>
          <p className="body-lg text-maze-muted max-w-md">{t('sub')}</p>
        </SectionHead>

        {/* The tiles are the page's own colour on the grey of the section:
            grey on grey left the text at 3.7:1. */}
        <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {steps.map((step, i) => (
            <Reveal as="li" key={step.title} delay={i * 0.06} className="bg-maze-black rounded-2xl p-6 md:p-8">
              <span className="label-sm text-maze-muted tabular-nums block mb-5 md:mb-10">{String(i + 1).padStart(2, '0')}</span>
              <h3 className="heading-md text-maze-cream mb-2 md:mb-3">{step.title}</h3>
              <p className="text-maze-muted leading-relaxed">{step.body}</p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  )
}
