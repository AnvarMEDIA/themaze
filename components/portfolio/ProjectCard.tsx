'use client'

import { useRef } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { Link } from '@/i18n/navigation'
import Image from 'next/image'
import { m, useInView, useReducedMotion } from 'framer-motion'
import type { Project } from '@/lib/types'
import { clientBeside, projectText } from '@/lib/projectText'
import { Arrow } from '@/components/ui/Arrow'
import { cn } from '@/lib/utils'

// Strong ease-out curve (Emil Kowalski)
const EASE_OUT = [0.23, 1, 0.32, 1] as const

interface Props {
  project: Project
  index: number
  layout?: 'grid' | 'list'
  /** The first row of a page's own grid: on screen from the first paint, no entrance. */
  still?: boolean
  /** The largest picture above the fold: preloaded instead of lazy. */
  priority?: boolean
  /** h3 under a section's own <h2>; h4 inside a smaller block. */
  as?: 'h3' | 'h4'
}

/**
 * One case in a grid or a list: on the homepage, in the portfolio, under a
 * service, beside another case. The picture, the name, what was done.
 */
export function ProjectCard({ project, index, layout = 'grid', still = false, priority = false, as: Title = 'h3' }: Props) {
  const t      = useTranslations('portfolio')
  const locale = useLocale()
  const reduce = useReducedMotion()
  const ref    = useRef<HTMLDivElement>(null)
  // Starts a little before the card comes into view, so that a quick scroll
  // finds pictures and not blank space. It used to wait until the card was
  // well inside the screen, and then up to three seconds more: the delay grew
  // with the card's number in the whole list.
  const inView = useInView(ref, { once: true, margin: '0px 0px 12% 0px' })

  const names    = t.raw('categories') as Record<string, string>
  const catLabel = project.categories.map((c) => names[c] ?? c).join(' · ')
  const { title, shortDescription } = projectText(project, locale)
  const year   = project.showYear !== false ? project.year : null
  const client = clientBeside(project, locale)

  // Neighbours in a row follow each other; the next row starts over.
  const reveal = {
    initial:    still ? false as const : reduce ? { opacity: 0 } : { opacity: 0, y: layout === 'list' ? 12 : 24 },
    animate:    still || inView ? { opacity: 1, y: 0 } : {},
    transition: { delay: layout === 'list' ? 0 : (index % 3) * 0.05, duration: reduce ? 0.2 : 0.45, ease: EASE_OUT },
  }

  if (layout === 'list') {
    return (
      <m.div ref={ref} {...reveal} className="border-b border-maze-border">
        <Link
          href={`/portfolio/${project.slug}`}
          className="flex items-center justify-between py-5 md:py-7 group gap-4 transition-transform duration-150 ease-out active:scale-[0.99]"
          data-cursor="view"
        >
          <div className="flex items-baseline gap-4 md:gap-10 flex-1 min-w-0">
            <span className="label-sm text-maze-muted w-6 shrink-0 tabular-nums">{String(index + 1).padStart(2, '0')}</span>
            <div className="min-w-0">
              <Title className="heading-md text-maze-cream">{title}</Title>
              {client && <p className="text-sm text-maze-muted mt-1">{client}</p>}
              <p className="text-sm text-maze-muted mt-1 md:hidden">{catLabel}</p>
            </div>
          </div>
          <div className="hidden md:flex items-center gap-8 shrink-0 text-sm text-maze-muted">
            <span>{catLabel}</span>
            {year && <span className="tabular-nums">{year}</span>}
          </div>
          <span className="shrink-0 w-11 h-11 rounded-full border border-maze-border flex items-center justify-center text-maze-muted transition-colors duration-200 group-hover:border-maze-lime group-hover:bg-maze-lime group-hover:text-maze-ink">
            <Arrow direction="up-right" className="text-base" />
          </span>
        </Link>
      </m.div>
    )
  }

  return (
    <m.div ref={ref} {...reveal}>
      <Link
        href={`/portfolio/${project.slug}`}
        className="group block transition-transform duration-150 ease-out active:scale-[0.985]"
        data-cursor="view"
      >
        <div className="relative aspect-[16/9] overflow-hidden rounded-xl bg-maze-gray">
          {/* Under the picture while it loads, and instead of one that is missing. */}
          <span
            aria-hidden="true"
            className="absolute inset-0 flex items-center justify-center text-6xl font-black select-none text-maze-cream opacity-10"
          >
            {title.slice(0, 2).toUpperCase()}
          </span>

          {project.coverImage && (
            <Image
              src={project.coverImage}
              alt={title}
              fill
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              priority={priority}
              className="object-cover transition-transform duration-500 ease-out motion-safe:group-hover:scale-[1.03]"
              onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
            />
          )}

          {/* What the project is, over the foot of the picture, under a mouse.
              The name is already below the card. */}
          {shortDescription && (
            <span
              aria-hidden="true"
              className={cn(
                'absolute inset-x-0 bottom-0 block bg-maze-black/85 px-5 py-4 opacity-0 transition-[transform,opacity] duration-200 ease-out group-hover:opacity-100',
                'motion-safe:translate-y-full motion-safe:group-hover:translate-y-0',
              )}
            >
              <span className="text-sm leading-relaxed text-maze-cream line-clamp-2">{shortDescription}</span>
            </span>
          )}
        </div>

        <div className="mt-4 flex items-baseline justify-between gap-4">
          <Title className="text-lg font-semibold leading-snug text-maze-cream">{title}</Title>
          {year && <span className="shrink-0 text-sm text-maze-muted tabular-nums">{year}</span>}
        </div>
        <p className="text-sm text-maze-muted mt-1">{catLabel}</p>
      </Link>
    </m.div>
  )
}
