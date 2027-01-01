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

/** What the client confirmed about a case; an empty string where nothing is written. */
export interface CaseFacts {
  task:     string
  solution: string
  duration: string
  quote:    string
  /** Who said it, and their position. */
  author:   string
  role:     string
}

/**
 * The optional facts of a case in one language. No fallback to another, unlike
 * the texts above: a Russian quote on an Uzbek page would be left untranslated
 * in the middle of it. The person's name alone may come from another language.
 */
export function caseFacts(p: Project, locale: string | undefined): CaseFacts {
  const l = siteLocale(locale)
  if (l === 'uz') return {
    task: first(p.taskUz), solution: first(p.solutionUz), duration: first(p.durationUz),
    quote: first(p.quoteUz), author: first(p.quoteAuthorUz, p.quoteAuthor, p.quoteAuthorRu), role: first(p.quoteRoleUz),
  }
  if (l === 'ru') return {
    task: first(p.taskRu), solution: first(p.solutionRu), duration: first(p.durationRu),
    quote: first(p.quoteRu), author: first(p.quoteAuthorRu, p.quoteAuthor, p.quoteAuthorUz), role: first(p.quoteRoleRu),
  }
  return {
    task: first(p.task), solution: first(p.solution), duration: first(p.duration),
    quote: first(p.quote), author: first(p.quoteAuthor, p.quoteAuthorUz, p.quoteAuthorRu), role: first(p.quoteRole),
  }
}

const plain = (v: string) => v.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

/**
 * The client's name, where it says something the title does not. Most cases
 * are called by the client ("Benaz", client "Benaz"), and printing both read
 * as a mistake on every card.
 */
export function clientBeside(p: Project, locale: string | undefined): string {
  const client = plain(p.client)
  const titles = [p.title, projectText(p, locale).title].map(plain)
  return client && !titles.some((x) => x.includes(client) || client.includes(x)) ? p.client : ''
}
