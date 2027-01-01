/** The legal documents: content/legal/<slug>.<locale>.md, at /legal/<slug>. */
export const LEGAL_SLUGS = ['privacy', 'terms', 'cookies'] as const
export type LegalSlug = (typeof LEGAL_SLUGS)[number]
