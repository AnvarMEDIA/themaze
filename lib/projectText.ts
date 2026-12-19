import type { Project } from './types'
import { siteLocale } from './locale'

/**
 * A project's words in one language. Uzbek falls back to Russian, then
 * English, for a field nobody has written yet: a reader in Tashkent reads
 * Russian far more often than English. Russian falls back to English, as
 * before.
 */
export interface ProjectText {
  title: string
  shortDescription: string
  description: string
  services: string[]
  results: string
  /** Admin overrides of the meta title and description; empty when unset. */
  metaTitle: string
  metaDescription: string
}

const first = (...v: Array<string | undefined>) => v.find((x) => x?.trim())?.trim() ?? ''
const firstList = (...v: Array<string[] | undefined>) => v.find((x) => x?.length) ?? []

export function projectText(p: Project, locale: string | undefined): ProjectText {
  const l = siteLocale(locale)
  if (l === 'uz') return {
    title: first(p.titleUz, p.titleRu, p.title),
    shortDescription: first(p.shortDescriptionUz, p.shortDescriptionRu, p.shortDescription),
    description: first(p.descriptionUz, p.descriptionRu, p.description),
    services: firstList(p.servicesUz, p.servicesRu, p.services),
    results: first(p.resultsUz, p.resultsRu, p.results),
    metaTitle: first(p.metaTitleUz),
    metaDescription: first(p.metaDescriptionUz),
  }
  if (l === 'ru') return {
    title: first(p.titleRu, p.title),
    shortDescription: first(p.shortDescriptionRu, p.shortDescription),
    description: first(p.descriptionRu, p.description),
    services: firstList(p.servicesRu, p.services),
    results: first(p.resultsRu, p.results),
    metaTitle: first(p.metaTitleRu),
    metaDescription: first(p.metaDescriptionRu),
  }
  return {
    title: first(p.title),
    shortDescription: first(p.shortDescription),
    description: first(p.description),
    services: p.services ?? [],
    results: first(p.results),
    metaTitle: first(p.metaTitle),
    metaDescription: first(p.metaDescription),
  }
}
