import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { ProjectCard } from '@/components/portfolio/ProjectCard'
import { Arrow } from '@/components/ui/Arrow'
import { SectionHead } from '@/components/ui/SectionHead'
import type { Project } from '@/lib/types'

/**
 * Six cases on the homepage. They arrive already drawn: a shuffle in here ran
 * once on the server and once more in the browser, and the two disagreed.
 * See app/(public)/[locale]/page.tsx.
 */
export function FeaturedWork({ projects }: { projects: Project[] }) {
  const t = useTranslations('featured')

  return (
    // The top matches the world map's bottom above it, so the line between
    // the two sits in the middle of the gap.
    <section className="px-6 md:px-10 pt-16 md:pt-24 pb-20 md:pb-28">
      <div className="max-w-[1440px] mx-auto">
        <SectionHead title={t('heading')}>
          <Link href="/portfolio" className="link-quiet hidden sm:inline-flex">
            {t('viewAll')}
            <Arrow className="btn-arrow" />
          </Link>
        </SectionHead>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-9">
          {projects.map((project, i) => (
            <ProjectCard key={project.id} project={project} index={i} />
          ))}
        </div>

        {/* On a phone the way on is after the last card, where the thumb is. */}
        <Link href="/portfolio" className="btn btn-outline w-full mt-10 sm:hidden">
          {t('viewAll')}
          <Arrow className="btn-arrow" />
        </Link>
      </div>
    </section>
  )
}
