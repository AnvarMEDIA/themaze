import { v4 as uuidv4 } from 'uuid'
import { readStoreOrLast, readStoreStrict, writeStore } from './store'
import { slugify } from './utils'
import uzSeed from '@/content/portfolio-uz.json'
import type { Project, PortfolioData, CreateProjectInput, UpdateProjectInput, ProjectCategory } from './types'

type StoredProject = Omit<Project, 'categories'> & { category?: ProjectCategory; categories?: ProjectCategory[] }

// The Uzbek texts of the projects published before the site had an Uzbek
// version (December 2026), keyed by slug.
//
// The store already holds Uzbek fields for many of them, left by an attempt
// in May that never shipped: machine Uzbek with Russian words and Cyrillic
// letters inside ("uy товarlari", "brendи"). Nobody could edit those — the
// admin had no Uzbek fields until now — so until a project's Uzbek is saved
// in the admin (`uzEditedAt`), this file wins over what is stored. After
// that the admin's text wins, and the file only fills a field left empty.
const UZ_SEED = uzSeed as Record<string, Partial<{ title: string; shortDescription: string; description: string; services: string[]; results: string }>>

function withUzbek(p: Project): Project {
  const seed = UZ_SEED[p.slug]
  if (!seed) return p
  const own = Boolean(p.uzEditedAt)
  const text = (mine: string | undefined, fallback: string | undefined) => (own && mine?.trim() ? mine : fallback ?? mine)
  return {
    ...p,
    titleUz:            text(p.titleUz, seed.title),
    shortDescriptionUz: text(p.shortDescriptionUz, seed.shortDescription),
    descriptionUz:      text(p.descriptionUz, seed.description),
    servicesUz:         own && p.servicesUz?.length ? p.servicesUz : seed.services ?? p.servicesUz,
    resultsUz:          text(p.resultsUz, seed.results),
    // May's meta texts are the same machine Uzbek; the page composes its own.
    metaTitleUz:        own ? p.metaTitleUz : '',
    metaDescriptionUz:  own ? p.metaDescriptionUz : '',
  }
}

const UZ_KEYS = ['titleUz', 'shortDescriptionUz', 'descriptionUz', 'servicesUz', 'resultsUz', 'metaTitleUz', 'metaDescriptionUz'] as const
/** A save that carries Uzbek fields is the admin's Uzbek from now on. */
const uzStamp = (input: object, now: string): { uzEditedAt?: string } =>
  UZ_KEYS.some((k) => k in input && (input as Record<string, unknown>)[k] !== undefined) ? { uzEditedAt: now } : {}

function normalize(p: StoredProject): Project {
  const categories = p.categories?.length ? p.categories
    : p.category ? [p.category] : ['branding' as ProjectCategory]
  const { category: _c, ...rest } = p as StoredProject & { category?: ProjectCategory }
  return withUzbek({ ...rest, categories } as Project)
}

/**
 * The projects, for showing. When the store cannot be read: the ones this
 * instance read last, else StoreReadError. It used to be the seed file, whose
 * seven samples then stood in for the portfolio: every real case answered
 * 404, which tells Google to drop the page, and a visitor saw work the studio
 * never did. An error (500) tells Google to come back later.
 */
async function readData(): Promise<PortfolioData> {
  const raw = await readStoreOrLast<{ projects: StoredProject[] }>('portfolio', { projects: [] })
  return { projects: raw.projects.map(normalize) }
}

/**
 * The projects, for changing: the stored ones or StoreReadError. A change is
 * saved over the whole list, so one built on anything else would replace the
 * portfolio with it.
 */
async function readDataToChange(): Promise<PortfolioData> {
  const raw = await readStoreStrict<{ projects: StoredProject[] }>('portfolio', { projects: [] })
  return { projects: raw.projects.map(normalize) }
}

async function writeData(data: PortfolioData): Promise<void> {
  return writeStore('portfolio', data)
}

export async function getAllProjects(opts: { includeDeleted?: boolean } = {}): Promise<Project[]> {
  const data = await readData()
  const rows = opts.includeDeleted ? data.projects : data.projects.filter((p) => !p.deletedAt)
  return rows.sort((a, b) => {
    const aHas = typeof a.sortOrder === 'number'
    const bHas = typeof b.sortOrder === 'number'
    if (aHas && bHas) return a.sortOrder! - b.sortOrder!
    if (aHas) return -1
    if (bHas) return 1
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  })
}

/** Public listings: hide drafts and deleted. */
export async function getPublishedProjects(): Promise<Project[]> {
  const all = await getAllProjects()
  return all.filter((p) => p.status !== 'draft')
}

/** Soft-delete: set deletedAt. Returns the project or null if not found. */
export async function softDeleteProject(id: string): Promise<Project | null> {
  const data = await readDataToChange()
  const idx  = data.projects.findIndex((p) => p.id === id)
  if (idx === -1) return null
  const now = new Date().toISOString()
  data.projects[idx] = { ...data.projects[idx], deletedAt: now, updatedAt: now }
  await writeData(data)
  return data.projects[idx]
}

/** Restore a soft-deleted project. */
export async function restoreProject(id: string): Promise<Project | null> {
  const data = await readDataToChange()
  const idx  = data.projects.findIndex((p) => p.id === id)
  if (idx === -1) return null
  const now = new Date().toISOString()
  data.projects[idx] = { ...data.projects[idx], deletedAt: null, updatedAt: now }
  await writeData(data)
  return data.projects[idx]
}

export async function reorderProjects(orderedIds: string[]): Promise<void> {
  const data = await readDataToChange()
  const index = new Map(orderedIds.map((id, i) => [id, i]))
  const now = new Date().toISOString()
  data.projects = data.projects.map((p) => {
    const next = index.get(p.id)
    if (next === undefined || next === p.sortOrder) return p
    return { ...p, sortOrder: next, updatedAt: now }
  })
  await writeData(data)
}

export async function getFeaturedProjects(): Promise<Project[]> {
  const all = await getPublishedProjects()
  return all.filter((p) => p.featured)
}

/**
 * How many projects a client or tag page must show to be indexed, linked and
 * listed in the sitemap. A page with one project repeats that project's own
 * page in thinner form: a client's sends the visitor to the project, a tag's
 * stays as noindex,follow. Linked from every case, 36 client pages in three
 * languages took the few visits Google makes here away from the cases.
 */
export const MIN_PROJECTS_TO_INDEX = 2

/**
 * The tags whose pages search engines may index. All 40 with two projects
 * used to be: 120 pages in three languages that no page linked to, which in
 * three months brought one click and 103 of the site's 1,460 impressions,
 * most of them to these two and to "rebranding", which is a category now
 * (Search Console, 24 December 2026). The rest stay open to visitors as
 * noindex,follow. Add one here once people look for it.
 */
export const INDEXED_TAGS: readonly string[] = ['fmcg', 'technology']

/** The tag pages to index, link and list: the chosen tags, with projects enough. */
export function indexedTagsOf(projects: Project[]): Array<{ slug: string; tag: string; count: number }> {
  return tagSlugsOf(projects, MIN_PROJECTS_TO_INDEX).filter((t) => INDEXED_TAGS.includes(t.slug))
}

/** Unique client slugs in a list of projects, with how many each has. */
export function clientSlugsOf(projects: Project[]): Array<{ slug: string; name: string; count: number }> {
  const map = new Map<string, { name: string; count: number }>()
  for (const p of projects) {
    const slug = slugify(p.client)
    if (!slug) continue
    const existing = map.get(slug)
    if (existing) existing.count += 1
    else           map.set(slug, { name: p.client, count: 1 })
  }
  return Array.from(map.entries()).map(([slug, v]) => ({ slug, ...v }))
}

/** Tag slugs in a list of projects used on at least `minCount` of them. */
export function tagSlugsOf(projects: Project[], minCount = MIN_PROJECTS_TO_INDEX): Array<{ slug: string; tag: string; count: number }> {
  const map = new Map<string, { tag: string; count: number }>()
  for (const p of projects) {
    for (const tag of p.tags ?? []) {
      const slug = slugify(tag)
      if (!slug) continue
      const existing = map.get(slug)
      if (existing) existing.count += 1
      else           map.set(slug, { tag, count: 1 })
    }
  }
  return Array.from(map.entries())
    .filter(([, v]) => v.count >= minCount)
    .map(([slug, v]) => ({ slug, ...v }))
}

/** Unique client slugs across published projects. */
export async function getClientSlugs(): Promise<Array<{ slug: string; name: string; count: number }>> {
  return clientSlugsOf(await getPublishedProjects())
}

/** Unique tag slugs across published projects (only tags used on ≥2 projects, to avoid orphan pages). */
export async function getTagSlugs(minCount = MIN_PROJECTS_TO_INDEX): Promise<Array<{ slug: string; tag: string; count: number }>> {
  return tagSlugsOf(await getPublishedProjects(), minCount)
}

export async function getProjectsByClientSlug(clientSlug: string): Promise<{ projects: Project[]; clientName: string } | null> {
  const all = await getPublishedProjects()
  const list = all.filter((p) => slugify(p.client) === clientSlug)
  if (list.length === 0) return null
  return { projects: list, clientName: list[0].client }
}

export async function getProjectsByTagSlug(tagSlug: string): Promise<{ projects: Project[]; tag: string } | null> {
  const all = await getPublishedProjects()
  let tagName = ''
  const list = all.filter((p) => {
    for (const t of p.tags ?? []) {
      if (slugify(t) === tagSlug) {
        if (!tagName) tagName = t
        return true
      }
    }
    return false
  })
  if (list.length === 0) return null
  return { projects: list, tag: tagName }
}

export async function getProjectBySlug(slug: string): Promise<Project | null> {
  const projects = await getAllProjects()
  return projects.find((p) => p.slug === slug) ?? null
}

export async function getProjectById(id: string): Promise<Project | null> {
  const projects = await getAllProjects()
  return projects.find((p) => p.id === id) ?? null
}

/**
 * A new project goes first: in the admin's list and on the site, which
 * share one order. Its place is one before the first one's, so no other
 * project is touched (their updatedAt is what the sitemap reports); it can
 * be moved like any other. Without a place of its own it would sort after
 * every project that has one, which, once the list has been reordered
 * even once, is all of them: the end of the list.
 */
export async function createProject(input: CreateProjectInput): Promise<Project> {
  const data = await readDataToChange()
  const now = new Date().toISOString()
  const places = data.projects.map((p) => p.sortOrder).filter((n): n is number => typeof n === 'number')
  const sortOrder = places.length ? Math.min(...places) - 1 : 0
  const project: Project = { ...input, ...uzStamp(input, now), sortOrder, id: uuidv4(), createdAt: now, updatedAt: now }
  data.projects.push(project)
  await writeData(data)
  return project
}

export async function updateProject(id: string, input: UpdateProjectInput): Promise<Project | null> {
  const data = await readDataToChange()
  const idx = data.projects.findIndex((p) => p.id === id)
  if (idx === -1) return null
  const now = new Date().toISOString()
  data.projects[idx] = { ...data.projects[idx], ...input, ...uzStamp(input, now), updatedAt: now }
  await writeData(data)
  return data.projects[idx]
}

export async function deleteProject(id: string): Promise<boolean> {
  const data = await readDataToChange()
  const initial = data.projects.length
  data.projects = data.projects.filter((p) => p.id !== id)
  if (data.projects.length === initial) return false
  await writeData(data)
  return true
}
