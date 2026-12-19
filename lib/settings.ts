import { readStore, readStoreStrict, writeStore } from './store'

export interface SiteSettings {
  email:         string
  phone:         string
  telegram:      string  // handle or full URL
  whatsapp:      string  // the number as people write it, or a wa.me link
  address:       string
  addressDetail: string
  instagram:     string
  behance:       string
  linkedin:      string
  twitter:       string
  favicon:       string  // URL to favicon (ICO / PNG / SVG)
}

const DEFAULT: SiteSettings = {
  email: '', phone: '', telegram: '',
  // The studio's WhatsApp, the same number as its phone (given 1 Dec 2026).
  // Unlike the other fields it has a value here, so it shows before anyone
  // saves Admin → Settings again; a value saved there, empty included, wins.
  whatsapp: '+998 99 722 70 70',
  address: '', addressDetail: '',
  instagram: '', behance: '', linkedin: '', twitter: '',
  favicon: '',
}

export async function getSettings(opts: { strict?: boolean } = {}): Promise<SiteSettings> {
  // strict: throw StoreReadError when the store cannot be read, instead of
  // falling back to the seed file (sample data) — for the Markdown pages.
  const stored = await (opts.strict ? readStoreStrict : readStore)<Partial<SiteSettings>>('settings', DEFAULT)
  return { ...DEFAULT, ...stored }
}

export async function saveSettings(settings: SiteSettings): Promise<void> {
  return writeStore('settings', settings)
}
