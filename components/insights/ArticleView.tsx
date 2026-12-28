import { getTranslations } from 'next-intl/server'
import Image from 'next/image'
import { Link } from '@/i18n/navigation'
import { JsonLd } from '@/components/JsonLd'
import { ServiceLinks } from '@/components/insights/ServiceLinks'
import { renderArticle } from '@/components/insights/renderArticle'
import { breadcrumbJsonLd, homeCrumb, insightsCrumb, postJsonLd } from '@/lib/jsonLd'
import { estimateReadTime, type Post } from '@/lib/posts'
import { postText, postsIn } from '@/lib/postText'
import { rankRelatedPosts, relatedProjectsForPost, servicesForPost } from '@/lib/recommend'
import { imageAlt } from '@/lib/projectMeta'
import { captionOf } from '@/lib/imageCaptions'
import { projectText } from '@/lib/projectText'
import { formatSiteTime } from '@/lib/siteTime'
import { INTL_LOCALE, pick, siteLocale } from '@/lib/locale'
import { localeHref } from '@/lib/seo'
import type { Project } from '@/lib/types'

interface Props {
  post: Post
  /** The published articles and cases: what this one can lead to. */
  posts: Post[]
  projects: Project[]
  locale: string
}

// Dates on the studio's clock (lib/siteTime): rendered on the server, on UTC,
// a post published between midnight and 05:00 in Tashkent showed the day before.
const day = (iso: string, locale: string) =>
  formatSiteTime(iso, INTL_LOCALE[siteLocale(locale)], { day: 'numeric', month: 'long', year: 'numeric' })

/** An article, as the visitor sees it: the public page and the admin's preview of a draft. */
export async function ArticleView({ post, posts, projects, locale }: Props) {
  const t = await getTranslations({ locale, namespace: 'insights' })
  const { title, excerpt, body } = postText(post, locale)
  // An article opens with its answer: the contents go under it, not over it.
  const firstHeading = body.search(/^#{1,2}\s/m)
  const lead = firstHeading < 0 ? body : body.slice(0, firstHeading)
  const { content: opening } = await renderArticle(lead)
  const { content, headings } = await renderArticle(body.slice(lead.length))
  const { minutes } = estimateReadTime(body)

  const published = day(post.publishedAt, locale)
  const updated   = day(post.updatedAt, locale)
  const changed   = updated !== published && new Date(post.updatedAt) > new Date(post.publishedAt)

  const related     = rankRelatedPosts(post, postsIn(posts, locale), 3)
  const relatedWork = relatedProjectsForPost(post, projects, 3)

  const crumbs = breadcrumbJsonLd([
    homeCrumb(locale, pick(locale, { en: 'Home', ru: 'Главная', uz: 'Bosh sahifa' })),
    insightsCrumb(locale, t('label')),
    { name: title, url: localeHref(locale, `insights/${post.slug}`) },
  ])

  return (
    <article className="pt-28 min-h-screen">
      <JsonLd data={[crumbs, postJsonLd(post, locale)]} />

      <div className="px-6 md:px-10 pb-14 border-b border-maze-border">
        <div className="max-w-3xl mx-auto">
          <Link
            href="/insights"
            className="label-sm text-maze-muted hover:text-maze-lime transition-colors mb-8 inline-flex items-center gap-2"
          >
            ← {t('back')}
          </Link>

          <h1 className="display-md text-maze-cream mt-6 mb-6">{title}</h1>
          {excerpt && <p className="body-lg text-maze-cream mb-8">{excerpt}</p>}

          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 label-sm text-maze-muted">
            <span>{post.author}</span>
            <span aria-hidden="true">·</span>
            <time dateTime={post.publishedAt}>{published}</time>
            {changed && (
              <>
                <span aria-hidden="true">·</span>
                <span>{t('updated')} <time dateTime={post.updatedAt}>{updated}</time></span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>{t('minutes', { count: minutes })}</span>
          </div>
        </div>
      </div>

      {post.coverImage && (
        <div className="w-full aspect-[21/9] relative bg-maze-gray">
          <Image
            src={post.coverImage}
            alt={captionOf(post.coverImage, locale)}
            fill
            priority
            sizes="100vw"
            className="object-cover"
          />
        </div>
      )}

      <div className="px-6 md:px-10 py-16 md:py-20">
        <div className="max-w-3xl mx-auto">
          {lead.trim() && <div className="prose-mdx text-maze-cream">{opening}</div>}
          {headings.length > 2 && (
            <nav aria-label={t('contents')} className="my-12 p-6 md:p-8 rounded-2xl border border-maze-border">
              <p className="label-sm text-maze-muted mb-4">{t('contents')}</p>
              <ol className="space-y-2.5">
                {headings.map((h) => (
                  <li key={h.id}>
                    <a
                      href={`#${h.id}`}
                      className="text-maze-cream underline decoration-maze-border decoration-1 underline-offset-[5px] transition-colors duration-200 hover:text-maze-lime hover:decoration-maze-lime"
                    >
                      {h.text}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          )}
          <div className="prose-mdx text-maze-cream">{content}</div>
        </div>
      </div>

      <ServiceLinks services={servicesForPost(post)} locale={locale} heading={t('services')} />

      {relatedWork.length > 0 && (
        <aside className="px-6 md:px-10 pb-24 border-t border-maze-border">
          <div className="max-w-5xl mx-auto pt-16">
            <h2 className="heading-lg text-maze-cream mb-10">{t('relatedWork')}</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {relatedWork.map((p) => (
                <Link key={p.id} href={`/portfolio/${p.slug}`} className="group block">
                  {p.coverImage && (
                    <div className="relative aspect-[16/10] rounded-xl overflow-hidden bg-maze-gray mb-4">
                      <Image
                        src={p.coverImage}
                        alt={imageAlt(p, p.coverImage, locale)}
                        fill
                        sizes="(max-width: 768px) 100vw, 33vw"
                        className="object-cover transition-transform duration-500 ease-out [@media(hover:hover)]:group-hover:scale-105"
                      />
                    </div>
                  )}
                  <p className="label-sm text-maze-lime mb-1">{p.client}</p>
                  <h3 className="font-semibold text-maze-cream group-hover:text-maze-lime transition-colors">
                    {projectText(p, locale).title}
                  </h3>
                </Link>
              ))}
            </div>
          </div>
        </aside>
      )}

      {related.length > 0 && (
        <aside className="px-6 md:px-10 pb-24 border-t border-maze-border">
          <div className="max-w-5xl mx-auto pt-16">
            <h2 className="heading-lg text-maze-cream mb-10">{t('relatedPosts')}</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {related.map((p) => (
                <Link key={p.id} href={`/insights/${p.slug}`} className="group block">
                  {p.coverImage && (
                    <div className="relative aspect-[16/10] rounded-xl overflow-hidden bg-maze-gray mb-4">
                      <Image
                        src={p.coverImage}
                        alt=""
                        fill
                        sizes="(max-width: 768px) 100vw, 33vw"
                        className="object-cover transition-transform duration-500 ease-out [@media(hover:hover)]:group-hover:scale-105"
                      />
                    </div>
                  )}
                  <p className="label-sm text-maze-muted mb-2">{day(p.publishedAt, locale)}</p>
                  <h3 className="font-semibold text-maze-cream group-hover:text-maze-lime transition-colors">
                    {postText(p, locale).title}
                  </h3>
                </Link>
              ))}
            </div>
          </div>
        </aside>
      )}
    </article>
  )
}
