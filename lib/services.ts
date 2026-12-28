/**
 * The ten services, in the order the site presents them. Each one has a page
 * at /services/<slug>; all but the logo also have a portfolio category with
 * the same slug (a logo is part of almost every case, so its page shows
 * logos picked from the cases instead: lib/logoWork.ts).
 *
 * Kept in a module of its own, with no imports, so client components can use
 * the list without pulling in the message files that lib/llms.ts reads.
 */
export const SERVICE_SLUGS = [
  'branding', 'rebranding', 'identity', 'logo', 'naming',
  'packaging', 'ui-ux', 'print', 'motion', 'strategy',
] as const

export type ServiceSlug = (typeof SERVICE_SLUGS)[number]

export function isServiceSlug(s: string): s is ServiceSlug {
  return (SERVICE_SLUGS as readonly string[]).includes(s)
}

/** The services a visitor of each service's page may need next to it, nearest first. */
export const RELATED_SERVICES: Record<ServiceSlug, readonly ServiceSlug[]> = {
  branding:   ['logo', 'identity', 'naming', 'strategy'],
  rebranding: ['strategy', 'identity', 'logo', 'naming'],
  identity:   ['logo', 'branding', 'print', 'motion'],
  logo:       ['identity', 'naming', 'branding', 'rebranding'],
  naming:     ['logo', 'strategy', 'branding', 'packaging'],
  packaging:  ['print', 'logo', 'identity', 'naming'],
  'ui-ux':    ['identity', 'motion', 'branding', 'strategy'],
  print:      ['packaging', 'identity', 'logo', 'motion'],
  motion:     ['logo', 'identity', 'ui-ux', 'print'],
  strategy:   ['branding', 'naming', 'rebranding', 'packaging'],
}
