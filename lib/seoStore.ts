import { readStore, readStoreStrict, updateStore } from './store'
import { completeSeo, NO_SEO, type SeoSettings } from './seoSettings'

const KEY = 'seo'

/** `strict`: fail rather than say there is nothing (for the panel, which would save over it). */
export async function getSeo({ strict = false }: { strict?: boolean } = {}): Promise<SeoSettings> {
  return completeSeo(await (strict ? readStoreStrict<unknown>(KEY, null) : readStore<unknown>(KEY, null)))
}

/** Changes what `change` changes and nothing else: two screens of the section may be open at once. */
export async function updateSeo(change: (now: SeoSettings) => SeoSettings): Promise<SeoSettings> {
  return completeSeo(await updateStore<unknown>(KEY, NO_SEO, (raw) => completeSeo(change(completeSeo(raw)))))
}
