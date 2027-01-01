import { LEGAL_SLUGS } from './legal'
import { SERVICE_SLUGS } from './services'
import { VALID_CATEGORIES } from './utils'
import type { Two } from './admin/lang'

/**
 * The public pages whose title and description are written in the panel's SEO
 * section, in the order it shows them. Projects and articles are not here:
 * theirs are in their own forms.
 */
export type PageGroup = 'main' | 'services' | 'categories' | 'legal'
export interface SeoPage { path: string; group: PageGroup }

export const PAGE_GROUPS: Record<PageGroup, Two> = {
  main: ['Main pages', 'Главные страницы'],
  services: ['Services', 'Услуги'],
  categories: ['Portfolio by type', 'Портфолио по направлениям'],
  legal: ['Legal', 'Юридические'],
}

export const SEO_PAGES: readonly SeoPage[] = [
  ...['', 'about', 'services', 'portfolio', 'insights', 'contact', 'brief', 'internship'].map((path) => ({ path, group: 'main' as const })),
  ...SERVICE_SLUGS.map((s) => ({ path: `services/${s}`, group: 'services' as const })),
  ...VALID_CATEGORIES.map((s) => ({ path: `portfolio/category/${s}`, group: 'categories' as const })),
  ...LEGAL_SLUGS.map((s) => ({ path: `legal/${s}`, group: 'legal' as const })),
]

const PATHS: ReadonlySet<string> = new Set(SEO_PAGES.map((p) => p.path))
export const isSeoPage = (path: string) => PATHS.has(path)
