import { getTranslations } from 'next-intl/server'
import { JsonLd } from '@/components/JsonLd'
import { faqJsonLd } from '@/lib/jsonLd'
import { seoSettings } from '@/lib/published'
import { questionsFor } from '@/lib/seoSettings'

/**
 * Questions and answers written in the panel (/login/seo/answers) for a page
 * that has none of its own. Nothing at all until there are some.
 */
export async function PageQuestions({ path, locale }: { path: string; locale: string }) {
  const questions = questionsFor(await seoSettings(), path, locale)
  if (!questions?.length) return null
  const t = await getTranslations({ locale, namespace: 'servicesPage.cluster._labels' })
  return (
    <section className="px-6 md:px-10 py-16 md:py-24 border-t border-maze-border">
      <JsonLd data={faqJsonLd(questions.map(({ q, a }) => ({ question: q, answer: a })), locale)} />
      <div className="max-w-3xl mx-auto">
        <h2 className="display-md text-maze-cream mb-12">{t('faq')}</h2>
        <QuestionList items={questions} />
      </div>
    </section>
  )
}

/** Opened one by one; the answers are in the HTML, closed or not. */
export function QuestionList({ items }: { items: Array<{ q: string; a: string }> }) {
  return (
    <div className="divide-y divide-maze-border border-y border-maze-border">
      {items.map((item, i) => (
        <details key={i} className="group">
          <summary className="flex items-baseline justify-between gap-4 cursor-pointer py-5 list-none [&::-webkit-details-marker]:hidden">
            <span className="heading-md text-maze-cream group-hover:text-maze-lime transition-colors">{item.q}</span>
            <span
              aria-hidden="true"
              className="label-sm text-maze-muted shrink-0 transition-transform duration-200 group-open:rotate-45"
            >
              +
            </span>
          </summary>
          <p className="body-lg text-maze-muted pb-6 leading-relaxed whitespace-pre-line">{item.a}</p>
        </details>
      ))}
    </div>
  )
}
