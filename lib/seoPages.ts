import { LEGAL_SLUGS } from './legal'
import { SERVICE_SLUGS } from './services'
import { VALID_CATEGORIES, categoryLabel } from './utils'
import type { Two } from './admin/lang'

/**
 * The public pages whose title and description are written in the panel's SEO
 * section, in the order it shows them. Projects and articles are not here:
 * theirs are in their own forms.
 */
export type PageGroup = 'main' | 'services' | 'categories' | 'legal'
export interface SeoPage { path: string; group: PageGroup; name: Two }

export const PAGE_GROUPS: Record<PageGroup, Two> = {
  main: ['Main pages', 'Главные страницы'],
  services: ['Services', 'Услуги'],
  categories: ['Portfolio by type', 'Портфолио по направлениям'],
  legal: ['Legal', 'Юридические'],
}

const MAIN: Record<string, Two> = {
  '': ['Homepage', 'Главная'],
  about: ['About', 'О нас'],
  services: ['All services', 'Все услуги'],
  portfolio: ['Portfolio', 'Портфолио'],
  insights: ['Articles', 'Статьи'],
  contact: ['Contact', 'Контакты'],
  brief: ['Brief', 'Бриф'],
  internship: ['Internship', 'Стажировка'],
}
const LEGAL: Record<(typeof LEGAL_SLUGS)[number], Two> = {
  privacy: ['Privacy policy', 'Конфиденциальность'],
  terms: ['Terms of use', 'Условия'],
  cookies: ['Cookies', 'Файлы cookie'],
}
const LOGO: Two = ['Logo design', 'Логотип']
const label = (slug: string): Two => [categoryLabel(slug, 'en'), categoryLabel(slug, 'ru')]

export const SEO_PAGES: readonly SeoPage[] = [
  ...Object.entries(MAIN).map(([path, name]) => ({ path, name, group: 'main' as const })),
  ...SERVICE_SLUGS.map((s) => ({ path: `services/${s}`, name: s === 'logo' ? LOGO : label(s), group: 'services' as const })),
  ...VALID_CATEGORIES.map((s) => ({ path: `portfolio/category/${s}`, name: label(s), group: 'categories' as const })),
  ...LEGAL_SLUGS.map((s) => ({ path: `legal/${s}`, name: LEGAL[s], group: 'legal' as const })),
]

const PATHS: ReadonlySet<string> = new Set(SEO_PAGES.map((p) => p.path))
export const isSeoPage = (path: string) => PATHS.has(path)
