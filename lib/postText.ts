import type { Two } from './admin/lang'
import type { Post } from './posts'
import { SITE_LOCALES, siteLocale, type SiteLocale } from './locale'

/**
 * An article in one language. No imports but types and the list of languages,
 * so the admin's client components can use it too.
 *
 * Unlike a case, an article never falls back to another language: a Russian
 * text at an Uzbek address would be a second copy of the Russian page, and no
 * answer to whoever opened it. Where there is no text there is no page.
 */
export interface PostText {
  title:   string
  excerpt: string
  body:    string
}

type Words = Pick<Post, 'title' | 'titleRu' | 'titleUz' | 'excerpt' | 'excerptRu' | 'excerptUz' | 'body' | 'bodyRu' | 'bodyUz'>

const t = (s?: string) => (s ?? '').replace(/\r\n/g, '\n').trim()

/** What is written in this language; empty strings where nothing is. */
export function postText(post: Words, locale: string | undefined): PostText {
  const l = siteLocale(locale)
  if (l === 'uz') return { title: t(post.titleUz), excerpt: t(post.excerptUz), body: t(post.bodyUz) }
  if (l === 'ru') return { title: t(post.titleRu), excerpt: t(post.excerptRu), body: t(post.bodyRu) }
  return { title: t(post.title), excerpt: t(post.excerpt), body: t(post.body) }
}

/** The languages the article can be read in: a title and a text are both there. */
export function postLocales(post: Words): SiteLocale[] {
  return SITE_LOCALES.filter((l) => {
    const { title, body } = postText(post, l)
    return Boolean(title && body)
  })
}

/** The articles that can be read in this language. */
export function postsIn<P extends Words>(posts: P[], locale: string | undefined): P[] {
  return posts.filter((p) => postLocales(p).includes(siteLocale(locale)))
}

/** The languages the section exists in: those with an article to show. */
export function sectionLocales(posts: Words[]): SiteLocale[] {
  return SITE_LOCALES.filter((l) => postsIn(posts, l).length > 0)
}

/** A name for a list that is not in any one language: the admin's, the statistics'. */
export function postName(post: Words): string {
  return t(post.title) || t(post.titleRu) || t(post.titleUz) || 'Untitled'
}

/** A fact the author still has to check, as the drafts mark it. */
const UNCHECKED = /\[\s*ПРОВЕРИТЬ/i

/** Why the article cannot go public as it stands, in English and Russian, or null. */
export function publishProblem(post: Words): Two | null {
  if (postLocales(post).length === 0) return ['Nothing to publish yet: add a title and a text in at least one language.', 'Публиковать пока нечего: добавьте заголовок и текст хотя бы на одном языке.']
  for (const l of SITE_LOCALES) {
    const { title, excerpt, body } = postText(post, l)
    if (UNCHECKED.test(`${title}\n${excerpt}\n${body}`)) {
      return [
        `The ${l.toUpperCase()} text still has a [ПРОВЕРИТЬ] mark. Check the fact, remove the mark, then publish.`,
        `В тексте ${l.toUpperCase()} осталась пометка [ПРОВЕРИТЬ]. Проверьте факт, уберите пометку и опубликуйте.`,
      ]
    }
  }
  return null
}

/**
 * The page's description for search results: whole sentences of the excerpt,
 * as many as fit, rather than a cut in the middle of one.
 */
export function leadSentences(excerpt: string, max = 160): string {
  const clean = excerpt.replace(/\s+/g, ' ').trim()
  if (clean.length <= max) return clean
  let lead = ''
  for (const s of clean.match(/[^.!?…]+[.!?…]+(?:\s|$)/g) ?? []) {
    if ((lead + s).trimEnd().length > max) break
    lead += s
  }
  return lead.trim()
}
