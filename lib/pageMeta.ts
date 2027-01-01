import type { Metadata } from 'next'
import { seoSettings } from './published'
import { pageMeta as build, type PageMetaInput } from './seo'
import { pageTextFor } from './seoSettings'

/**
 * A page's metadata, with the title and the description written for it in the
 * panel (/login/seo/pages) put over its own. Every public page builds its
 * metadata through here.
 *
 * Apart from lib/seo because that one is also read in the browser, and this
 * reads the store.
 */
export async function pageMeta(input: PageMetaInput): Promise<Metadata> {
  const written = pageTextFor(await seoSettings(), input.path ?? '', input.locale)
  return build({ ...input, ...written })
}
