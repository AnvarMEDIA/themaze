import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { routing } from '@/i18n/routing'
import { Link } from '@/i18n/navigation'
import Image from 'next/image'
import { estimateReadTime } from '@/lib/posts'
import { publishedPosts } from '@/lib/published'
import { postsIn, postText, sectionLocales } from '@/lib/postText'
import { JsonLd } from '@/components/JsonLd'
import { blogJsonLd, breadcrumbJsonLd, homeCrumb, insightsCrumb, postListJsonLd } from '@/lib/jsonLd'
import { pageMeta } from '@/lib/pageMeta'
import { missingPage } from '@/lib/missingPage'
import { formatSiteTime } from '@/lib/siteTime'
import { pick, INTL_LOCALE, siteLocale } from '@/lib/locale'

interface Props {
  params: { locale: string }
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }))
}

/**
 * The section exists in a language once an article is published in it, and
 * until then answers 404: nothing leads to it, and an empty list is no page.
 */
export async function generateMetadata({ params: { locale } }: Props): Promise<Metadata> {
  const all = await publishedPosts()
  if (!postsIn(all, locale).length) return missingPage(locale)
  const t = await getTranslations({ locale, namespace: 'insights' })
  return pageMeta({
    locale,
    path: 'insights',
    title: t('metaTitle'),
    description: t('metaDesc'),
    available: sectionLocales(all),
    feed: true,
  })
}

// The publication date on the studio's clock (lib/siteTime): rendered on the
// server, on UTC, a post published between midnight and 05:00 in Tashkent
// showed the day before.
function fmt(iso: string, locale: string) {
  return formatSiteTime(iso, INTL_LOCALE[siteLocale(locale)], {
    day: 'numeric', month: 'long', year: 'numeric',
  })
}

export default async function InsightsPage({ params: { locale } }: Props) {
  setRequestLocale(locale)
  const posts = postsIn(await publishedPosts(), locale)
  if (!posts.length) notFound()
  const t = await getTranslations({ locale, namespace: 'insights' })

  const crumbs = breadcrumbJsonLd([
    homeCrumb(locale, pick(locale, { en: 'Home', ru: 'Главная', uz: 'Bosh sahifa' })),
    insightsCrumb(locale, t('label')),
  ])

  return (
    <div className="min-h-screen">
      <JsonLd data={[crumbs, blogJsonLd(locale), postListJsonLd(posts, locale)]} />

      <section className="pt-28 pb-16 px-6 md:px-10 border-b border-maze-border">
        <div className="max-w-[1440px] mx-auto">
          <p className="label-sm text-maze-lime mb-5">{t('label')}</p>
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
            <h1 className="display-md text-maze-cream max-w-xl">{t('heading')}</h1>
            <p className="body-lg text-maze-muted max-w-sm md:text-right">{t('subtitle')}</p>
          </div>
        </div>
      </section>

      <section className="pt-12 pb-24 px-6 md:px-10">
        <div className="max-w-[1440px] mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {posts.map((p) => {
              const { title, excerpt, body } = postText(p, locale)
              const { minutes } = estimateReadTime(body)
              return (
                <Link
                  key={p.id}
                  href={`/insights/${p.slug}`}
                  data-cursor="view"
                  className="group card-lift rounded-2xl overflow-hidden border border-maze-border bg-maze-dark/30 hover:border-maze-lime/40 flex flex-col"
                >
                  {p.coverImage && (
                    <div className="relative aspect-[16/10] bg-maze-gray overflow-hidden">
                      <Image
                        src={p.coverImage}
                        alt=""
                        fill
                        sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-cover transition-transform duration-500 [@media(hover:hover)]:group-hover:scale-105"
                      />
                    </div>
                  )}
                  <div className="p-6 flex flex-col flex-1">
                    <div className="flex items-center gap-3 label-sm text-maze-muted mb-4">
                      <span>{fmt(p.publishedAt, locale)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{t('minutes', { count: minutes })}</span>
                    </div>
                    <h2 className="heading-md text-maze-cream mb-3 transition-colors [@media(hover:hover)]:group-hover:text-maze-lime">
                      {title}
                    </h2>
                    {excerpt && (
                      <p className="body-lg text-maze-muted flex-1 line-clamp-3">{excerpt}</p>
                    )}
                  </div>
                </Link>
              )
            })}
          </div>
        </div>
      </section>
    </div>
  )
}
