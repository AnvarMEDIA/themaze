import type { ReactNode } from 'react'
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
    <>
      <JsonLd data={faqJsonLd(questions.map(({ q, a }) => ({ question: q, answer: a })), locale)} />
      <QuestionsSection heading={t('faq')} items={questions} />
    </>
  )
}

/** The heading on the page's left edge, the questions beside it; on a phone, under it. */
export function QuestionsSection({ heading, lead, items }: { heading: string; lead?: ReactNode; items: Array<{ q: string; a: string }> }) {
  return (
    <section className="px-6 md:px-10 py-20 md:py-28 border-t border-maze-border">
      <div className="max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-x-12 gap-y-10">
        <div className="lg:col-span-5">
          <h2 className="display-md text-maze-cream max-w-[14ch]">{heading}</h2>
          {lead && <p className="body-lg text-maze-muted mt-5 max-w-md">{lead}</p>}
        </div>
        <div className="lg:col-span-7"><QuestionList items={items} /></div>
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
          <summary className="flex items-start justify-between gap-5 cursor-pointer py-5 list-none [&::-webkit-details-marker]:hidden">
            <span className="text-lg md:text-xl font-semibold leading-snug text-maze-cream">{item.q}</span>
            {/* A plus that turns into a cross. */}
            <svg
              viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true"
              className="w-6 h-6 shrink-0 mt-0.5 text-maze-cream transition-transform duration-200 ease-out group-open:rotate-45"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
          </summary>
          <p className="body-lg text-maze-muted pb-6 md:pr-12 whitespace-pre-line">{item.a}</p>
        </details>
      ))}
    </div>
  )
}
