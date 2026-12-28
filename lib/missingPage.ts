import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { siteLocale } from './locale'
import { notFoundMetadata } from './seo'

/**
 * Metadata of an address that leads nowhere: what a page returns from
 * `generateMetadata` before it calls `notFound()`.
 *
 * The 404 page has the same title of its own, and the HTML carries it, but
 * the browser then takes the title from the page that was asked for. Without
 * one there the tab turned to the English homepage's.
 */
export async function missingPage(locale?: string): Promise<Metadata> {
  const t = await getTranslations({ locale: siteLocale(locale), namespace: 'notFound' })
  return { ...notFoundMetadata, title: t('metaTitle') }
}
