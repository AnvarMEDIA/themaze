import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { routing } from '@/i18n/routing'
import { Link } from '@/i18n/navigation'
import Image from 'next/image'
import { getPublishedPosts, estimateReadTime } from '@/lib/posts'
import { JsonLd } from '@/components/JsonLd'
import { blogJsonLd, breadcrumbJsonLd, homeCrumb, postListJsonLd } from '@/lib/jsonLd'
import { pageMeta, notFoundMetadata } from '@/lib/seo'
import { INSIGHTS_ENABLED } from '@/lib/features'
import { formatSiteTime } from '@/lib/siteTime'
import { pick, localized, INTL_LOCALE, siteLocale } from '@/lib/locale'

interface Props {
  params: { locale: string }
}

export const dynamic = 'force-dynamic'

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }))
}

export async function generateMetadata({ params: { locale } }: Props): Promise<Metadata> {
  if (!INSIGHTS_ENABLED) return notFoundMetadata
  const t = await getTranslations({ locale, namespace: 'insights' })
  // An empty journal is a thin page: while nothing is published it stays out
  // of the index (and out of the sitemap) rather than competing for the
  // studio's own name with a heading and no content. It re-enters on its own
  // the moment a first post goes live.
  const posts = await getPublishedPosts()
  return pageMeta({
    locale,
    path: 'insights',
    title: t('metaTitle'),
    description: t('metaDesc'),
    ...(posts.length === 0 ? { robots: { index: false, follow: true } } : {}),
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
  // Switched off in lib/features.ts: the journal answers 404 until it's back.
  if (!INSIGHTS_ENABLED) notFound()
  setRequestLocale(locale)
  const [t, posts] = await Promise.all([
    getTranslations({ locale, namespace: 'insights' }),
    getPublishedPosts(),
  ])

  const crumbs = breadcrumbJsonLd([
    homeCrumb(locale, pick(locale, { en: 'Home', ru: 'Главная', uz: 'Bosh sahifa' })),
    { name: t('heading'), url: `${process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.maze.uz'}${locale === 'en' ? '' : '/' + locale}/insights` },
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
          {posts.length === 0 ? (
            <div className="py-24 text-center text-maze-muted">
              <p className="body-lg">{t('empty')}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {posts.map((p) => {
                const title   = localized(locale, p.title,   p.titleRu,   p.titleUz)
                const excerpt = localized(locale, p.excerpt, p.excerptRu, p.excerptUz)
                const body    = localized(locale, p.body,    p.bodyRu,    p.bodyUz)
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
                          alt={title}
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
                        <span>{minutes} {pick(locale, { en: 'min', ru: 'мин', uz: 'daq' })}</span>
                      </div>
                      <h2 className="heading-md text-maze-cream mb-3 transition-colors [@media(hover:hover)]:group-hover:text-maze-lime">
                        {title}
                      </h2>
                      {excerpt && (
                        <p className="body-lg text-maze-muted flex-1 line-clamp-3">{excerpt}</p>
                      )}
                      {p.tags.length > 0 && (
                        <div className="flex flex-wrap gap-2 mt-5 pt-4 border-t border-maze-border">
                          {p.tags.slice(0, 4).map((tag) => (
                            <span key={tag} className="label-sm text-maze-muted">#{tag}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
