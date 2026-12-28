export type ProjectCategory =
  | 'branding'
  | 'rebranding'
  | 'identity'
  | 'naming'
  | 'packaging'
  | 'ui-ux'
  | 'print'
  | 'motion'
  | 'strategy'

export interface Project {
  id: string
  slug: string
  title: string
  titleRu?: string
  titleUz?: string
  client: string
  categories: ProjectCategory[]
  year: number
  /** Show the year on the public site. Undefined is treated as true. */
  showYear?: boolean
  description: string
  descriptionRu?: string
  descriptionUz?: string
  shortDescription: string
  shortDescriptionRu?: string
  shortDescriptionUz?: string
  coverImage: string
  images: string[]
  tags: string[]
  services: string[]
  servicesRu?: string[]
  servicesUz?: string[]
  featured: boolean
  accentColor: string
  results?: string
  resultsRu?: string
  resultsUz?: string
  /**
   * What the client confirmed about the case, each field optional. Shown only
   * in the language it is written in (lib/projectText, caseFacts): none of it
   * can be guessed or stood in for.
   */
  task?: string
  taskRu?: string
  taskUz?: string
  solution?: string
  solutionRu?: string
  solutionUz?: string
  duration?: string
  durationRu?: string
  durationUz?: string
  quote?: string
  quoteRu?: string
  quoteUz?: string
  quoteAuthor?: string
  quoteAuthorRu?: string
  quoteAuthorUz?: string
  quoteRole?: string
  quoteRoleRu?: string
  quoteRoleUz?: string
  sortOrder?: number
  status?: 'draft' | 'published'
  deletedAt?: string | null
  /** What an image shows, keyed by its URL, in each language. An empty one falls back (lib/projectMeta, imageAlt). */
  imageAlts?: Record<string, string>
  imageAltsRu?: Record<string, string>
  imageAltsUz?: Record<string, string>
  /** SEO overrides — leave blank to use auto-generated defaults. */
  metaTitle?: string
  metaTitleRu?: string
  metaTitleUz?: string
  metaDescription?: string
  metaDescriptionRu?: string
  metaDescriptionUz?: string
  /** When the project's Uzbek was last saved in the admin; until then content/portfolio-uz.json wins. */
  uzEditedAt?: string
  createdAt: string
  updatedAt: string
}

export interface PortfolioData {
  projects: Project[]
}

export type CreateProjectInput = Omit<Project, 'id' | 'createdAt' | 'updatedAt'>
export type UpdateProjectInput = Partial<CreateProjectInput>
