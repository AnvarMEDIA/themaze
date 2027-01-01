import { getTranslations } from 'next-intl/server'
import Image from 'next/image'
import { Link } from '@/i18n/navigation'
import { indexedTagsOf, MIN_PROJECTS_TO_INDEX } from '@/lib/portfolio'
import type { Post } from '@/lib/posts'
import type { Project } from '@/lib/types'
import { rankRelatedProjects, relatedPostsForProject } from '@/lib/recommend'
import { Arrow } from '@/components/ui/Arrow'
import { BackLink } from '@/components/ui/PageHeader'
import { ProjectCard } from '@/components/portfolio/ProjectCard'
import { ProjectGallery } from '@/components/portfolio/ProjectGallery'
import { JsonLd } from '@/components/JsonLd'
import { breadcrumbJsonLd, projectJsonLd, homeCrumb, portfolioCrumb } from '@/lib/jsonLd'
import { imageAlt } from '@/lib/projectMeta'
import { cn, slugify } from '@/lib/utils'
import { paragraphs } from '@/lib/paragraphs'
import { pick } from '@/lib/locale'
import { postsIn, postText } from '@/lib/postText'
import { serviceOf } from '@/lib/serviceLinks'
import { caseFacts, clientBeside, projectText } from '@/lib/projectText'

interface Props {
  project: Project
  /** The published projects: what this one is related to, and its neighbours. */
  all: Project[]
  posts: Post[]
  locale: string
}

/** A case, as the visitor sees it: the public page and the admin's preview of a draft. */
export async function ProjectView({ project, all, posts, locale }: Props) {
  const t = await getTranslations({ locale, namespace: 'portfolio' })

  // Weighted recommendations (same client ≫ category > tags > services,
  // recency tie-break) plus cross-links to insights on the same topics.
  const related = rankRelatedProjects(project, all, 3)
  const journal = relatedPostsForProject(project, postsIn(posts, locale), 2)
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
  const client = clientBeside(project, locale)
  const names  = t.raw('categories') as Record<string, string>
  // The first three, and any that has a page of its own.
  const tags = project.tags
    .map((tag) => ({ tag, page: tagPages.has(slugify(tag)) }))
    .filter(({ page }, i) => i < 3 || page)
  // Filled in the admin once the client has confirmed them; empty ones leave no trace.
  const { task, solution, duration, quote, author, role } = caseFacts(project, locale)

  const crumbs = breadcrumbJsonLd([
    homeCrumb(locale, pick(locale, { en: 'Home', ru: 'Главная', uz: 'Bosh sahifa' })),
    portfolioCrumb(locale, pick(locale, { en: 'Portfolio', ru: 'Портфолио', uz: 'Portfolio' })),
    {
      name: title,
      url: `${process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.maze.uz'}${locale === 'en' ? '' : '/' + locale}/portfolio/${project.slug}`,
    },
  ])

  return (
    <article className="min-h-screen">
      <JsonLd data={[crumbs, projectJsonLd(project, locale)]} />
      {/* Hero */}
      <header className="px-6 md:px-10 pt-24 md:pt-28 pb-10 md:pb-14">
        <div className="max-w-[1440px] mx-auto">
          <BackLink href="/portfolio">{t('backToWork')}</BackLink>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-x-12 gap-y-8 mt-4 md:mt-6">
            <div className="lg:col-span-8">
              <h1 className="display-lg text-maze-cream">{title}</h1>
              {/* The client only where the name does not already say it. */}
              {client && <p className="heading-md text-maze-muted mt-4">{client}</p>}
              <div className="flex flex-wrap gap-2 mt-6">
                {project.categories.map((c) => (
                  <Link key={c} href={`/portfolio/category/${c}`} className="chip">{names[c] ?? c}</Link>
                ))}
              </div>
            </div>

            <dl className="lg:col-span-4 flex flex-wrap lg:justify-end gap-x-10 gap-y-5 self-end">
              {project.showYear !== false && (
                <div>
                  <dt className="text-sm text-maze-muted mb-1">{t('year')}</dt>
                  <dd className="text-lg font-semibold text-maze-cream tabular-nums">{project.year}</dd>
                </div>
              )}
              {duration && (
                <div>
                  <dt className="text-sm text-maze-muted mb-1">{t('duration')}</dt>
                  <dd className="text-lg font-semibold text-maze-cream">{duration}</dd>
                </div>
              )}
            </dl>
          </div>
        </div>
      </header>

      {/* Cover image: wide on a wide screen, and not a strip on a phone */}
      <div className="w-full aspect-video md:aspect-[21/9] relative bg-maze-gray overflow-hidden">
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
      <div className="px-6 md:px-10 py-14 md:py-20">
        <div className="max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-x-12 gap-y-14">
          <div className="lg:col-span-7">
            <h2 className="heading-lg text-maze-cream mb-5">{t('aboutProject')}</h2>
            <div className="space-y-4">
              {paragraphs(description).map((text, i) => (
                <p key={i} className={i === 0 ? 'text-lg md:text-xl leading-relaxed text-maze-cream text-pretty' : 'body-lg text-maze-muted'}>{text}</p>
              ))}
            </div>

            {[{ heading: t('task'), text: task }, { heading: t('solution'), text: solution }].map(({ heading, text }) => text && (
              <section key={heading} className="mt-10">
                <h2 className="heading-md text-maze-cream mb-3">{heading}</h2>
                <p className="body-lg text-maze-muted whitespace-pre-line">{text}</p>
              </section>
            ))}

            {results && (
              <div className="mt-10 p-6 md:p-8 rounded-2xl bg-maze-dark">
                <p className="text-sm text-maze-muted mb-2">{t('results')}</p>
                <p className="text-lg md:text-xl font-semibold leading-snug text-maze-cream">{results}</p>
              </div>
            )}

            {quote && (
              <figure className="mt-10">
                <p className="text-sm text-maze-muted mb-3">{t('clientQuote')}</p>
                <blockquote className="heading-md text-maze-cream leading-snug whitespace-pre-line">{quote}</blockquote>
                {(author || role) && (
                  <figcaption className="mt-5">
                    {author && <span className="block font-semibold text-maze-cream">{author}</span>}
                    {role && <span className="block text-maze-muted">{role}</span>}
                  </figcaption>
                )}
              </figure>
            )}
          </div>

          <div className="lg:col-span-4 lg:col-start-9">
            <div className="lg:sticky lg:top-28">
              <h2 className="text-base font-semibold text-maze-cream mb-2">{t('servicesDelivered')}</h2>
              <ul className="divide-y divide-maze-border border-y border-maze-border">
                {services.map((s) => {
                  // The service has a page of its own: the line leads to it.
                  const page = serviceOf(s)
                  return (
                    <li key={s}>
                      {page ? (
                        <Link href={`/services/${page}`} className="group flex items-center justify-between gap-4 min-h-[48px] py-2 text-maze-cream">
                          {s}
                          <Arrow className="btn-arrow text-maze-muted" />
                        </Link>
                      ) : (
                        <span className="flex items-center min-h-[48px] py-2 text-maze-cream">{s}</span>
                      )}
                    </li>
                  )
                })}
              </ul>

              {tags.length > 0 && (
                <div className="mt-8">
                  <h2 className="text-base font-semibold text-maze-cream mb-3">{t('tags')}</h2>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-maze-muted">
                    {tags.map(({ tag, page }) => page
                      ? <Link key={tag} href={`/portfolio/tag/${slugify(tag)}`} className="inline-flex items-center min-h-[44px] lg:min-h-[32px] text-maze-cream underline underline-offset-4 decoration-maze-border hover:decoration-maze-cream transition-[text-decoration-color] duration-200">{tag}</Link>
                      : <span key={tag}>{tag}</span>)}
                  </div>
                </div>
              )}

              <div className="mt-10">
                <p className="text-base font-semibold text-maze-cream mb-4">{t('likeProject')}</p>
                <Link href="/contact" className="btn btn-primary">
                  {t('startSimilar')}
                  <Arrow direction="up-right" className="btn-arrow" />
                </Link>
                {clientPage && (
                  <div className="mt-3">
                    <Link href={clientPage} className="link-quiet">
                      {pick(locale, { en: `All work for ${project.client}`, ru: `Все работы для ${project.client}`, uz: `${project.client} uchun barcha ishlar` })}
                      <Arrow className="btn-arrow" />
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Gallery — fullscreen lightbox slider */}
        <ProjectGallery
          images={project.images.map((url) => ({ url, alt: imageAlt(project, url, locale) }))}
          title={title}
          heading={t('gallery')}
        />

        {/* Related work — ranked by shared client, category, tags & services */}
        {related.length > 0 && (
          <section className="max-w-[1440px] mx-auto mt-20 md:mt-28 pt-12 border-t border-maze-border">
            <h2 className="heading-lg text-maze-cream mb-8">{t('relatedProjects')}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-10">
              {related.map((p, i) => <ProjectCard key={p.id} project={p} index={i} />)}
            </div>
          </section>
        )}

        {/* Related reading — articles sharing this project's topics,
            threading internal links between cases and articles. */}
        {journal.length > 0 && (
          <aside className="max-w-[1440px] mx-auto mt-20 pt-12 border-t border-maze-border">
            <h2 className="heading-lg text-maze-cream mb-8">{pick(locale, { en: 'Related reading', ru: 'Статьи по теме', uz: 'Mavzuga oid maqolalar' })}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {journal.map((post) => {
                const jTitle = postText(post, locale).title
                return (
                  <Link
                    key={post.id}
                    href={`/insights/${post.slug}`}
                    className="group flex items-center gap-4 p-4 rounded-xl border border-maze-border transition-colors hover:border-maze-lime"
                    data-cursor="view"
                  >
                    {post.coverImage && (
                      <div className="relative w-28 h-20 shrink-0 rounded-lg overflow-hidden bg-maze-gray">
                        <Image src={post.coverImage} alt="" fill sizes="112px" className="object-cover" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm text-maze-muted mb-1">{pick(locale, { en: 'Article', ru: 'Статья', uz: 'Maqola' })}</p>
                      <h3 className="font-semibold text-maze-cream">{jTitle}</h3>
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
            aria-label={pick(locale, { en: 'More projects', ru: 'Другие проекты', uz: 'Boshqa loyihalar' })}
            className="max-w-[1440px] mx-auto mt-16 md:mt-20 pt-10 border-t border-maze-border grid grid-cols-1 md:grid-cols-2 gap-4"
          >
            {([
              [prev, 'prev', pick(locale, { en: 'Previous project', ru: 'Предыдущий проект', uz: 'Oldingi loyiha' })],
              [next, 'next', pick(locale, { en: 'Next project', ru: 'Следующий проект', uz: 'Keyingi loyiha' })],
            ] as const).map(([p, rel, label]) => p && (
              <Link
                key={rel}
                href={`/portfolio/${p.slug}`}
                rel={rel}
                data-cursor="view"
                className={cn(
                  'group flex items-center gap-4 p-3 md:p-4 rounded-xl border border-maze-border transition-[transform,border-color] duration-150 ease-out hover:border-maze-cream active:scale-[0.985]',
                  rel === 'next' && 'md:flex-row-reverse md:text-right md:col-start-2',
                )}
              >
                {p.coverImage && (
                  <span className="relative w-28 md:w-36 aspect-[16/10] shrink-0 rounded-lg overflow-hidden bg-maze-gray">
                    <Image src={p.coverImage} alt="" fill sizes="144px" className="object-cover" />
                  </span>
                )}
                <span className="min-w-0">
                  <span className={cn('flex items-center gap-2 text-sm text-maze-muted mb-1', rel === 'next' && 'md:flex-row-reverse')}>
                    <Arrow direction={rel === 'prev' ? 'left' : 'right'} className="btn-arrow" />
                    {label}
                  </span>
                  <span className="block text-lg md:text-xl font-semibold leading-snug text-maze-cream line-clamp-2">{projectText(p, locale).title}</span>
                </span>
              </Link>
            ))}
          </nav>
        )}
      </div>
    </article>
  )
}
