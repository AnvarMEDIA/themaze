import { createElement } from 'react'
import { codeProblem, headElements } from '@/lib/siteCode'
import type { SiteCode } from '@/lib/seoSettings'
import { PastedHtml } from './PastedHtml'

/**
 * The code written in the panel (/login/seo/code), on every page of the site
 * and nowhere else: the panel is a document of its own and never carries it.
 *
 * It is read again here. Something that would break the page is left out even
 * if it got into the store past the panel.
 */

/** HTML's names where React has others. The rest pass as they are. */
const PROPS: Record<string, string> = {
  class: 'className', charset: 'charSet', 'http-equiv': 'httpEquiv', crossorigin: 'crossOrigin', referrerpolicy: 'referrerPolicy',
  fetchpriority: 'fetchPriority', nomodule: 'noModule', itemprop: 'itemProp', imagesrcset: 'imageSrcSet', imagesizes: 'imageSizes',
}
/** There or not: `async=""` means yes, and React would read it as no. */
const FLAGS = new Set(['async', 'defer', 'nomodule', 'disabled'])

/** Inside <head>, as elements: React keeps that part of the page itself and has no place for raw HTML there. */
export function HeadCode({ code }: { code: SiteCode }) {
  if (!code.on) return null
  return (
    <>
      {headElements(code.head).map(({ tag, attrs, inner }, i) => createElement(tag, {
        key: i,
        ...Object.fromEntries(Object.entries(attrs)
          .filter(([name]) => name !== 'style')
          .map(([name, value]) => [PROPS[name] ?? name, FLAGS.has(name) ? true : value === true ? '' : value])),
        ...(inner ? { dangerouslySetInnerHTML: { __html: inner } } : {}),
        // A script may have changed its neighbours before React looks.
        suppressHydrationWarning: true,
      }))}
    </>
  )
}

/** At the beginning or the end of <body>, as it was pasted. */
export function BodyCode({ code, place }: { code: SiteCode; place: 'bodyStart' | 'bodyEnd' }) {
  const html = code[place]
  if (!code.on || !html.trim() || codeProblem(html, 'body')) return null
  return <PastedHtml html={html} place={place} />
}
