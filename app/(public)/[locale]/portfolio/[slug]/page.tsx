import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import Image from 'next/image'
import { Link } from '@/i18n/navigation'
import { routing } from '@/i18n/routing'
import { getProjectBySlug, getPublishedProjects, indexedTagsOf, MIN_PROJECTS_TO_INDEX } from '@/lib/portfolio'
import { getPublishedPosts } from '@/lib/posts'
import { INSIGHTS_ENABLED } from '@/lib/features'
import { rankRelatedProjects, relatedPostsForProject } from '@/lib/recommend'
import { ProjectGallery } from '@/components/portfolio/ProjectGallery'
import { JsonLd } from '@/components/JsonLd'
import { breadcrumbJsonLd, projectJsonLd, homeCrumb, portfolioCrumb } from '@/lib/jsonLd'
import { pageMeta, notFoundMetadata } from '@/lib/seo'
import { getAdminSession } from '@/lib/auth'
import { imageAlt, projectMetaTitle, projectMetaDescription } from '@/lib/projectMeta'
import { slugify } from '@/lib/utils'
import { pick, localized } from '@/lib/locale'
import { serviceOf } from '@/lib/serviceLinks'
import { projectText } from '@/lib/projectText'

interface Props {
  params: { locale: string; slug: string }
}

// Projects come from the dynamic store and the page reads the admin
// session for draft preview (a dynamic, cookie-based API). Without
// force-dynamic the route is SSG: a project published after the last
// deploy isn't prerendered, renders on-demand in static mode, and 500s
// (DYNAMIC_SERVER_USAGE). Matches the insights detail + listing pages.
export const dynamic = 'force-dynamic'

export async function generateStaticParams() {
  const projects = await getPublishedProjects().catch(() => [])
  return routing.locales.flatMap((locale) =>
    projects.map((project) => ({ locale, slug: project.slug }))
  )
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const project = await getProjectBySlug(params.slug)
  if (!project) return notFoundMetadata
  // Admin overrides (metaTitle / metaDescription) win; otherwise we
  // generate "{title} — {category} for {client}" plus shortDescription.
  // OG / Twitter image is auto-generated via opengraph-image.tsx.
  const title = projectMetaTitle(project, params.locale)
  const desc  = projectMetaDescription(project, params.locale)
  return pageMeta({
    locale: params.locale,
    path: `portfolio/${project.slug}`,
    title,
    description: desc,
    type: 'article',
    article: {
      publishedTime: project.createdAt,
      modifiedTime:  project.updatedAt,
      tags: [...(project.categories ?? []), ...(project.tags ?? [])],
    },
  })
}

export default async function ProjectPage({ params }: Props) {
  const { locale, slug } = params
  setRequestLocale(locale)

  const t       = await getTranslations({ locale, namespace: 'portfolio' })
  const project = await getProjectBySlug(slug)

  if (!project) notFound()

  if (project.status === 'draft') {
    const authed = await getAdminSession()
    if (!authed) notFound()
  }

  const [all, allPosts] = await Promise.all([
    getPublishedProjects(),
    INSIGHTS_ENABLED ? getPublishedPosts() : Promise.resolve([]),
  ])
  // Weighted recommendations (same client ≫ category > tags > services,
  // recency tie-break) plus cross-links to insights on the same topics.
  const related = rankRelatedProjects(project, all, 3)
  const journal = relatedPostsForProject(project, allPosts, 2)
  // The client's own page, linked once it has more to show than this project.
  // The slug is empty for a name with no Latin letters ("Поволожский…").
  const clientSlug = slugify(project.client)
  const clientPage = clientSlug && all.filter((p) => slugify(p.client) === clientSlug).length >= MIN_PROJECTS_TO_INDEX
    ? `/portfolio/client/${clientSlug}`
    : null

  // Tags with a page worth opening (lib/portfolio, INDEXED_TAGS) are links.
  const tagPages = new Set(indexedTagsOf(all).map((x) => x.slug))

  // Prev / next neighbour in the published portfolio ordering, for
  // internal linking and "keep scrolling" UX.
  const idx  = all.findIndex((p) => p.id === project.id)
  const prev = idx > 0                 ? all[idx - 1] : null
  const next = idx >= 0 && idx < all.length - 1 ? all[idx + 1] : null

  const { title, description, shortDescription, results, services } = projectText(project, locale)

  const crumbs = breadcrumbJsonLd([
    homeCrumb(locale, pick(locale, { en: 'Home', ru: 'Главная', uz: 'Bosh sahifa' })),
    portfolioCrumb(locale, pick(locale, { en: 'Portfolio', ru: 'Портфолио', uz: 'Portfolio' })),
    {
      name: title,
      url: `${process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.maze.uz'}${locale === 'en' ? '' : '/' + locale}/portfolio/${project.slug}`,
    },
  ])

  return (
    <article className="pt-28 min-h-screen">
      <JsonLd data={[crumbs, projectJsonLd(project, locale)]} />
      {/* Hero */}
      <div className="px-6 md:px-10 pb-14 border-b border-maze-border">
        <div className="max-w-[1440px] mx-auto">
          <Link
            href="/portfolio"
            className="label-sm text-maze-muted hover:text-maze-lime transition-colors mb-8 inline-flex items-center gap-2"
          >
            {t('backToWork')}
          </Link>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 mt-6">
            <div>
              <div className="flex flex-wrap gap-2 mb-4">
                {project.categories.map((c) => (
                  <Link
                    key={c}
                    href={`/portfolio/category/${c}`}
                    className="label-sm text-maze-lime hover:text-maze-cream transition-colors"
                  >
                    {(t.raw('categories') as Record<string,string>)[c] ?? c}
                  </Link>
                ))}
              </div>
              <h1 className="display-md text-maze-cream mb-4">{title}</h1>
              {clientPage ? (
                <Link
                  href={clientPage}
                  className="heading-md text-maze-muted hover:text-maze-cream transition-colors inline-block"
                >
                  {project.client}
                </Link>
              ) : (
                <p className="heading-md text-maze-muted">{project.client}</p>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-6 lg:items-end">
              {project.showYear !== false && (
                <div>
                  <p className="label-sm text-maze-muted mb-1">{t('year')}</p>
                  <p className="font-semibold text-maze-cream">{project.year}</p>
                </div>
              )}
              <div>
                <p className="label-sm text-maze-muted mb-1">{t('category')}</p>
                <p className="font-semibold text-maze-cream">
                  {project.categories.map((c) => (t.raw('categories') as Record<string,string>)[c] ?? c).join(', ')}
                </p>
              </div>
              <div>
                <p className="label-sm text-maze-muted mb-2">{t('tags')}</p>
                <div className="flex flex-wrap gap-1">
                  {project.tags.map((tag) => ({ tag, page: tagPages.has(slugify(tag)) }))
                    // The first three, and any that has a page of its own.
                    .filter(({ page }, i) => i < 3 || page)
                    .map(({ tag, page }) => {
                      const chip = 'label-sm px-2 py-0.5 border border-maze-border rounded-full text-maze-muted'
                      return page ? (
                        <Link key={tag} href={`/portfolio/tag/${slugify(tag)}`} className={`${chip} transition-colors hover:text-maze-cream hover:border-maze-cream`}>
                          {tag}
                        </Link>
                      ) : <span key={tag} className={chip}>{tag}</span>
                    })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Cover image */}
      <div className="w-full aspect-[21/9] relative bg-maze-gray overflow-hidden">
        {project.coverImage && (
          <Image
            src={project.coverImage}
            alt={imageAlt(project, project.coverImage, locale)}
            fill
            priority
            sizes="100vw"
            className="object-cover"
          />
        )}
      </div>

      {/* Content */}
      <div className="px-6 md:px-10 py-20">
        <div className="max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-3 gap-16">
          <div className="lg:col-span-2">
            <h2 className="heading-lg text-maze-cream mb-6">{t('aboutProject')}</h2>
            <p className="body-lg text-maze-muted leading-relaxed mb-8">{description}</p>

            {results && (
              <div className="p-6 border border-maze-lime/30 rounded-xl bg-maze-lime/5">
                <p className="label-sm text-maze-lime mb-2">{t('results')}</p>
                <p className="body-lg text-maze-cream">{results}</p>
              </div>
            )}
          </div>

          <div>
            <div className="sticky top-28">
              <h3 className="label-sm text-maze-muted mb-4">{t('servicesDelivered')}</h3>
              <ul className="space-y-3">
                {services.map((s) => {
                  // The service has a page of its own: the line leads to it.
                  const page = serviceOf(s)
                  return (
                    <li key={s} className="flex items-center gap-3">
                      <span className="w-1.5 h-1.5 rounded-full bg-maze-lime shrink-0" />
                      {page ? (
                        <Link
                          href={`/services/${page}`}
                          className="body-lg text-maze-cream underline decoration-maze-border decoration-1 underline-offset-[6px] transition-colors duration-200 hover:text-maze-lime hover:decoration-maze-lime"
                        >
                          {s}
                        </Link>
                      ) : (
                        <span className="body-lg text-maze-cream">{s}</span>
                      )}
                    </li>
                  )
                })}
              </ul>

              <div className="mt-10 pt-8 border-t border-maze-border">
                <p className="label-sm text-maze-muted mb-4">{t('likeProject')}</p>
                <Link
                  href="/contact"
                  className="inline-flex items-center gap-2 px-5 py-3 bg-maze-lime text-maze-ink font-bold rounded-full label-sm hover:bg-maze-paper transition-colors"
                >
                  {t('startSimilar')} ↗
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Gallery — fullscreen lightbox slider */}
        <ProjectGallery
          images={project.images.map((url) => ({ url, alt: imageAlt(project, url, locale) }))}
          title={project.title}
          heading={t('gallery')}
        />

        {/* Related work — ranked by shared client, category, tags & services */}
        {related.length > 0 && (
          <div className="max-w-[1440px] mx-auto mt-24 pt-12 border-t border-maze-border">
            <h3 className="heading-md text-maze-cream mb-8">{t('relatedProjects')}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {related.map((p) => {
                const rTitle = projectText(p, locale).title
                return (
                  <Link
                    key={p.id}
                    href={`/portfolio/${p.slug}`}
                    className="group block"
                    data-cursor="view"
                  >
                    {p.coverImage && (
                      <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-maze-gray border border-maze-border mb-4">
                        <Image
                          src={p.coverImage}
                          alt={imageAlt(p, p.coverImage, locale)}
                          fill
                          sizes="(max-width: 768px) 100vw, 33vw"
                          className="object-cover transition-transform duration-500 ease-out [@media(hover:hover)]:group-hover:scale-105"
                        />
                      </div>
                    )}
                    <p className="label-sm text-maze-lime mb-2">
                      {p.categories.map((c) => (t.raw('categories') as Record<string,string>)[c] ?? c).join(' · ')}
                    </p>
                    <h4 className="heading-md text-maze-cream transition-colors duration-200 [@media(hover:hover)_and_(pointer:fine)]:group-hover:text-maze-lime">{rTitle}</h4>
                    <p className="label-sm text-maze-muted mt-1">{p.client}</p>
                  </Link>
                )
              })}
            </div>
          </div>
        )}

        {/* From the journal — insights sharing this project's topics,
            threading internal links between portfolio and blog. */}
        {journal.length > 0 && (
          <aside className="max-w-[1440px] mx-auto mt-20 pt-12 border-t border-maze-border">
            <h3 className="heading-md text-maze-cream mb-8">{pick(locale, { en: 'From the journal', ru: 'Из журнала', uz: 'Jurnaldan' })}</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {journal.map((post) => {
                const jTitle = localized(locale, post.title, post.titleRu, post.titleUz)
                return (
                  <Link
                    key={post.id}
                    href={`/insights/${post.slug}`}
                    className="group flex items-center gap-4 p-4 rounded-xl border border-maze-border transition-colors hover:border-maze-lime"
                    data-cursor="view"
                  >
                    {post.coverImage && (
                      <div className="relative w-28 h-20 shrink-0 rounded-lg overflow-hidden bg-maze-gray">
                        <Image src={post.coverImage} alt={jTitle} fill sizes="112px" className="object-cover" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="label-sm text-maze-lime mb-1">{pick(locale, { en: 'Article', ru: 'Статья', uz: 'Maqola' })}</p>
                      <h4 className="font-semibold text-maze-cream group-hover:text-maze-lime transition-colors">{jTitle}</h4>
                    </div>
                  </Link>
                )
              })}
            </div>
          </aside>
        )}

        {/* Prev / next — neighbour links keep visitors in the portfolio
            and pass internal PageRank between cases. */}
        {(prev || next) && (
          <nav
            aria-label="Project navigation"
            className="max-w-[1440px] mx-auto mt-20 pt-10 border-t border-maze-border grid grid-cols-1 md:grid-cols-2 gap-4"
          >
            {prev ? (
              <Link
                href={`/portfolio/${prev.slug}`}
                className="group block p-5 rounded-xl border border-maze-border transition-colors hover:border-maze-lime"
                rel="prev"
                data-cursor="view"
              >
                <p className="label-sm text-maze-muted mb-2">← {pick(locale, { en: 'Previous', ru: 'Предыдущий', uz: 'Oldingisi' })}</p>
                <p className="heading-md text-maze-cream group-hover:text-maze-lime transition-colors truncate">
                  {projectText(prev, locale).title}
                </p>
                <p className="label-sm text-maze-muted mt-1 truncate">{prev.client}</p>
              </Link>
            ) : <span />}
            {next ? (
              <Link
                href={`/portfolio/${next.slug}`}
                className="group block p-5 rounded-xl border border-maze-border transition-colors hover:border-maze-lime md:text-right"
                rel="next"
                data-cursor="view"
              >
                <p className="label-sm text-maze-muted mb-2">{pick(locale, { en: 'Next', ru: 'Следующий', uz: 'Keyingisi' })} →</p>
                <p className="heading-md text-maze-cream group-hover:text-maze-lime transition-colors truncate">
                  {projectText(next, locale).title}
                </p>
                <p className="label-sm text-maze-muted mt-1 truncate">{next.client}</p>
              </Link>
            ) : <span />}
          </nav>
        )}
      </div>
    </article>
  )
}
