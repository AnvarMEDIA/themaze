import captions from '@/content/image-alts.json'
import { siteLocale, type SiteLocale } from './locale'

/**
 * What each picture of the cases shows, in the three languages: written from
 * the pictures themselves, one by one. Before, every photo of a case carried
 * the same words ("Branding project for …").
 *
 * Keyed by the file's own name, which the upload makes unique. A picture
 * added or replaced in the admin is not here until someone describes it: there
 * its own caption fields are used, and without them the general phrase
 * (lib/projectMeta). Server only, for its size.
 */
const CAPTIONS = captions as Record<string, Partial<Record<SiteLocale, string>>>

export const imageKey = (url: string) => url.split(/[?#]/)[0].split('/').pop() ?? url

/** What the picture shows, or an empty string when nobody has said. */
export function captionOf(url: string, locale: string | undefined): string {
  return CAPTIONS[imageKey(url)]?.[siteLocale(locale)] ?? ''
}
