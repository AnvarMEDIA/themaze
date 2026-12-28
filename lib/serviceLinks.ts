import type { Project, ProjectCategory } from './types'
import { SERVICE_SLUGS, type ServiceSlug } from './services'

/**
 * Which service page a line of "Services delivered" on a case stands for.
 *
 * The names are typed by hand in the admin, in three languages, and one
 * service goes by several ("Corporate Identity", "Фирменный стиль",
 * "Брендбук"), so they are recognised by their words. A name that is part of
 * a service rather than one of them (a palette, a type system) leads nowhere.
 */
const RULES: ReadonlyArray<readonly [ServiceSlug, RegExp]> = [
  ['motion',     /motion|animation|моушн|анимаци|animatsiya/i],
  ['naming',     /\bnaming\b|нейминг|\bneyming\b/i],
  ['rebranding', /rebrand|ребренд|rebrend/i],
  ['logo',       /\blogo\b|логотип|logotip/i],
  ['strategy',   /brand strategy|positioning|бренд-стратеги|стратеги\S* бренда|позиционировани|brend strategiya|pozitsiya/i],
  ['packaging',  /packag|\blabel|упаков|этикет|qadoq|etiketka/i],
  ['identity',   /identity|guidelines|brand ?book|фирменн\S+ стил|айдентик|брендбук|firma uslubi|brendbuk/i],
  ['ui-ux',      /\bu[ix]\b/i],
  ['print',      /^print|подготовка к печати|полиграф|bosmaga|poligraf/i],
  ['branding',   /^(branding|брендинг|brending)( |$)/i],
]

export function serviceOf(name: string): ServiceSlug | null {
  return RULES.find(([, words]) => words.test(name.trim()))?.[0] ?? null
}

/** How well a case shows a service: filed under it and done in it, filed, or done. */
function fit(p: Project, slug: ServiceSlug): number {
  const filed = p.categories.includes(slug as ProjectCategory)
  const done  = (p.services ?? []).some((s) => serviceOf(s) === slug)
  return filed && done ? 3 : filed ? 2 : done ? 1 : 0
}

/** As many cases as a service page shows: two rows of three. */
const SHOWN = 6

/** The studio's free name generator, a site of its own. */
export const NAME_GENERATOR_URL = 'https://naming.maze.uz'

/**
 * The cases each service page shows, chosen for all the pages together.
 *
 * Every page used to take the first three of its category, and as the same
 * cases are filed under several, branding, naming and identity showed the
 * same three. Now the service with the fewest cases to its name chooses
 * first, and a case already taken is used again only when there is nothing
 * else: that way the pages differ, and lead to nearly every case there is.
 *
 * The logo page has six logos of its own choosing (lib/logoWork).
 */
export function casesByService(projects: Project[]): Record<ServiceSlug, Project[]> {
  const chosen = Object.fromEntries(SERVICE_SLUGS.map((s) => [s, []])) as unknown as Record<ServiceSlug, Project[]>
  const fits = SERVICE_SLUGS.filter((s) => s !== 'logo').map((slug) => ({
    slug,
    // sort() is stable: cases that fit equally stay in the site's order.
    cases: projects.map((p) => ({ p, n: fit(p, slug) })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n).map((x) => x.p),
  }))
  const taken = new Set<string>()
  for (const { slug, cases } of fits.sort((a, b) => a.cases.length - b.cases.length)) {
    const fresh = cases.filter((p) => !taken.has(p.id))
    const again = cases.filter((p) => taken.has(p.id))
    const found = fresh.length + again.length
    // Whole rows, unless there is not even one.
    const count = found >= SHOWN ? SHOWN : Math.min(found, 3)
    const list  = new Set([...fresh, ...again].slice(0, count))
    chosen[slug] = cases.filter((p) => list.has(p))
    for (const p of chosen[slug]) taken.add(p.id)
  }
  return chosen
}
