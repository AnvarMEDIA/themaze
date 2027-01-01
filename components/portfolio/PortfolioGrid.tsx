'use client'

import { useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { m, AnimatePresence } from 'framer-motion'
import { Link } from '@/i18n/navigation'
import { ProjectCard } from './ProjectCard'
import type { Project, ProjectCategory } from '@/lib/types'

interface Props {
  projects: Project[]
  /** Set on a category landing page — disables client-side category
   *  switching; chips become navigation links instead. */
  activeCategory?: ProjectCategory
  /** Off on a client's or a tag's page: its few projects are not the whole
   *  portfolio, and the counts on the chips would be wrong. */
  filters?: boolean
}

const ALL = 'all'

const GridIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <rect x="0" y="0" width="7" height="7" fill="currentColor" rx="1.5" />
    <rect x="9" y="0" width="7" height="7" fill="currentColor" rx="1.5" />
    <rect x="0" y="9" width="7" height="7" fill="currentColor" rx="1.5" />
    <rect x="9" y="9" width="7" height="7" fill="currentColor" rx="1.5" />
  </svg>
)

const ListIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <rect x="0" y="2" width="16" height="2" fill="currentColor" rx="1" />
    <rect x="0" y="7" width="16" height="2" fill="currentColor" rx="1" />
    <rect x="0" y="12" width="16" height="2" fill="currentColor" rx="1" />
  </svg>
)

export function PortfolioGrid({ projects, activeCategory, filters = true }: Props) {
  const t = useTranslations('portfolio')
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const rail = useRef<HTMLDivElement>(null)

  // On a phone the chips are one row that scrolls: bring the chosen one in.
  useEffect(() => {
    const el     = rail.current
    const active = el?.querySelector<HTMLElement>('[aria-current="page"]')
    if (el && active && active.offsetLeft + active.offsetWidth > el.clientWidth) el.scrollLeft = active.offsetLeft - 24
  }, [activeCategory])

  const currentKey: ProjectCategory | 'all' = activeCategory ?? ALL
  const visible = activeCategory
    ? projects.filter((p) => p.categories.includes(activeCategory))
    : projects

  const names = t.raw('categories') as Record<string, string>

  // Counted against the full list, so a category page shows the others too.
  // The fullest first: in the order of the data the first chip was UI/UX
  // with a project or two.
  const allCats = Array.from(new Set(projects.flatMap((p) => p.categories))) as ProjectCategory[]
  const filterOptions = [
    { id: ALL as 'all', label: t('allWork'), count: projects.length, href: '/portfolio' as const },
    ...allCats
      .map((c) => ({
        id:    c,
        label: names[c] ?? c,
        count: projects.filter((p) => p.categories.includes(c)).length,
        href:  `/portfolio/category/${c}` as const,
      }))
      .sort((a, b) => b.count - a.count),
  ]

  return (
    <div>
      {/* Real links, so each category has an address of its own. */}
      {filters && (
        <div
          ref={rail}
          className="relative no-scrollbar -mx-6 px-6 md:mx-0 md:px-0 flex gap-2 overflow-x-auto md:flex-wrap md:overflow-visible"
        >
          {filterOptions.map(({ id, label, count, href }) => (
            <Link key={id} href={href} aria-current={currentKey === id ? 'page' : undefined} className="chip shrink-0">
              {label}
              <span className={currentKey === id ? 'tabular-nums' : 'tabular-nums text-maze-muted'}>{count}</span>
            </Link>
          ))}
        </div>
      )}

      <div className={`flex items-center justify-between gap-4 mb-6 md:mb-8 ${filters ? 'mt-5 md:mt-6' : ''}`}>
        <p className="text-sm text-maze-muted">{t('projectCount', { count: visible.length })}</p>

        <div className="flex gap-1 rounded-full p-1 border border-maze-border">
          {([
            { id: 'grid' as const, Icon: GridIcon, label: t('gridView') },
            { id: 'list' as const, Icon: ListIcon, label: t('listView') },
          ] as const).map(({ id, Icon, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => setView(id)}
              title={label}
              aria-label={label}
              aria-pressed={view === id}
              className={[
                'w-11 h-11 md:w-9 md:h-9 flex items-center justify-center rounded-full transition-colors duration-150',
                view === id
                  ? 'bg-maze-lime text-maze-ink'
                  : 'text-maze-muted hover:text-maze-cream',
              ].join(' ')}
            >
              <Icon />
            </button>
          ))}
        </div>
      </div>

      {/* `initial={false}`: the first view is part of the page and is simply
          there; only a switch between the two is animated. */}
      <AnimatePresence mode="wait" initial={false}>
        {visible.length === 0 ? (
          <m.p
            key="empty"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="body-lg text-maze-muted text-center py-20"
          >
            {t('empty')}
          </m.p>
        ) : (
          <m.div
            key={`${view}-${currentKey}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
            className={view === 'grid'
              ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-9'
              : 'border-t border-maze-border'}
          >
            {visible.map((project, i) => (
              <ProjectCard
                key={project.id}
                project={project}
                index={i}
                layout={view}
                still={i < 3}
                priority={view === 'grid' && i === 0}
              />
            ))}
          </m.div>
        )}
      </AnimatePresence>
    </div>
  )
}
