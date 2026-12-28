import type { Project } from './types'

/**
 * The logos /services/logo shows: one of each kind, so the page answers
 * "what can a logo be" and not only "what have you done".
 *
 * `picture` is the place in the case's own order, the cover first. A case
 * that is unpublished, deleted or renamed is skipped and the next case with
 * a logo among its services takes its place, without a kind.
 */
export type LogoKind = 'lettering' | 'monogram' | 'mascot' | 'emblem' | 'symbol' | 'wordmark'

const PICKED: ReadonlyArray<{ slug: string; picture: number; kind: LogoKind }> = [
  { slug: 'buro-beauty',               picture: 2, kind: 'symbol' },
  { slug: 'hocolate',                  picture: 0, kind: 'lettering' },
  { slug: 'tristar-gold',              picture: 0, kind: 'monogram' },
  { slug: 'aaa-ice-cream',             picture: 2, kind: 'mascot' },
  { slug: 'davlat-va-huquq-instituti', picture: 1, kind: 'emblem' },
  { slug: 'unto',                      picture: 2, kind: 'wordmark' },
]

export interface LogoWork { project: Project; image: string; kind: LogoKind | null }

/** The case's pictures, the cover first and once. */
const picturesOf = (p: Project): string[] =>
  Array.from(new Set([p.coverImage, ...(p.images ?? [])].filter(Boolean)))

const madeALogo = (p: Project) => (p.services ?? []).some((s) => /logo/i.test(s))

export function logoWorks(projects: Project[], count = 6): LogoWork[] {
  const works: LogoWork[] = []
  for (const { slug, picture, kind } of PICKED) {
    const project = projects.find((p) => p.slug === slug)
    const pictures = project ? picturesOf(project) : []
    if (project && pictures.length) works.push({ project, image: pictures[picture] ?? pictures[0], kind })
  }
  for (const project of projects) {
    if (works.length >= count) break
    if (!madeALogo(project) || works.some((w) => w.project.id === project.id)) continue
    const [image] = picturesOf(project)
    if (image) works.push({ project, image, kind: null })
  }
  return works.slice(0, count)
}
