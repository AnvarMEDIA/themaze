/**
 * Who the studio is, in one place: the name, how to reach it, where it is,
 * when it is open, its profiles. The structured data, the contact page, the
 * footer, the Markdown pages and llms.txt all read it from here, so no two
 * of them can disagree.
 *
 * Email, phone, messengers and social links are edited in the admin
 * (Settings) and win over the values below, which are the same ones and
 * stand in when the store cannot be read.
 */
import type { SiteSettings } from './settings'
import { pick } from './locale'
import { telegramDisplay, telegramHref, whatsappDisplay, whatsappHref } from './utils'

export interface Office {
  /** The street address as it is on the building, per language. */
  street: { en: string; ru: string; uz: string }
  postalCode?: string
  /** The pin on the map. Left out until someone has checked it. */
  geo?: { latitude: number; longitude: number }
  /** Where "show on the map" leads. */
  mapUrl: string
  hours?: {
    /** As people read it: "Пн–Пт, 10:00–19:00". */
    text:   { en: string; ru: string; uz: string }
    /** As schema.org wants it. */
    days:   Array<'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday'>
    opens:  string
    closes: string
  }
}

/**
 * The office, or null while its address is not confirmed by the owner: the
 * site, the admin and the maps named different streets (December 2026), and
 * a wrong address in search is worse than none. While it is null the street,
 * the hours and the map link are published nowhere: only the city is.
 * Filled in, all of them appear everywhere at once.
 */
export const OFFICE: Office | null = null

export const COMPANY = {
  name: 'MAZE Studio',
  // Other names people know or search for. One spelling everywhere else.
  alternateName: ['MAZE', 'Maze Agency', 'Maze Creative', 'MAZE Branding Studio', 'MAZE Design Studio'],
  foundedIn: 2019,
  email:     'go@themaze.uz',
  phone:     '+998 99 722 70 70',
  telegram:  'https://t.me/mazeuz',
  instagram: 'https://instagram.com/maze.creative',
  behance:   'https://behance.net/mazeagency',
  linkedin:  'https://linkedin.com/company/mazestudio',
  /** Pages about the studio that are not a social profile in the admin. */
  profiles:  ['https://yandex.uz/maps/org/maze_agency/194139053519/'],
  country:   'UZ',
  city:      { en: 'Tashkent', ru: 'Ташкент', uz: 'Toshkent' },
  cityFull:  { en: 'Tashkent, Uzbekistan', ru: 'Ташкент, Узбекистан', uz: 'Toshkent, Oʻzbekiston' },
  logo:      'https://1jorjbbfajvf5rug.public.blob.vercel-storage.com/maze_logo.svg',
  /** A work of the studio, not its logo: what a map card or a business result shows. */
  image:     '/company/maze-studio-work-axelus.jpg',
} as const

export interface Social { label: string; href: string }

export interface Company {
  name:     string
  email:    string
  phone:    { text: string; href: string }
  telegram: { text: string; href: string }
  /** Null when the number is cleared in the admin: no WhatsApp on the site then. */
  whatsapp: { text: string; href: string } | null
  socials:  Social[]
  /** Every public profile, for schema.org's sameAs. */
  sameAs:   string[]
  office:   Office | null
}

/** The studio's details as published: the admin's values over the ones above. */
export function companyOf(settings: SiteSettings | null, office: Office | null = OFFICE): Company {
  const phone    = settings?.phone    || COMPANY.phone
  const telegram = settings?.telegram || COMPANY.telegram
  const whatsapp = settings?.whatsapp ?? ''

  // Once any profile is saved in the admin the admin's list is the list, so
  // clearing one there takes it off the site.
  const edited = !!(settings?.instagram || settings?.behance || settings?.linkedin || settings?.twitter)
  const links  = edited && settings
    ? { instagram: settings.instagram, behance: settings.behance, linkedin: settings.linkedin, twitter: settings.twitter }
    : { instagram: COMPANY.instagram, behance: COMPANY.behance, linkedin: COMPANY.linkedin, twitter: '' }

  const socials: Social[] = [
    { label: 'Instagram',   href: links.instagram },
    { label: 'Behance',     href: links.behance },
    { label: 'LinkedIn',    href: links.linkedin },
    { label: 'Telegram',    href: telegramHref(telegram) },
    { label: 'X (Twitter)', href: links.twitter },
  ].filter((s) => s.href)

  return {
    name:     COMPANY.name,
    email:    settings?.email || COMPANY.email,
    phone:    { text: phone, href: `tel:${phone.replace(/[^\d+]/g, '')}` },
    telegram: { text: telegramDisplay(telegram), href: telegramHref(telegram) },
    whatsapp: whatsapp ? { text: whatsappDisplay(whatsapp), href: whatsappHref(whatsapp) } : null,
    socials,
    sameAs:   [...socials.map((s) => s.href), ...COMPANY.profiles],
    office,
  }
}

/** The address in one line and one language: the street when there is an office, else the city. */
export function addressLine(locale: string, office: Office | null = OFFICE): string {
  const city = pick(locale, COMPANY.cityFull)
  return office ? `${pick(locale, office.street)}, ${city}` : city
}

/**
 * A title without the studio's name at its end, whichever way it was typed:
 * "Centromed — брендинг | MAZE Creative" → "Centromed — брендинг". The name
 * is then added back in its one spelling (lib/seo.ts, resolveTitle). Titles
 * written in the admin had three spellings of it.
 */
export function withoutStudioName(title: string): string {
  return title.replace(/\s*[|·—–-]\s*maze(?:\s+(?:studio|creative|agency|branding(?:\s+studio)?|design(?:\s+studio)?))?\s*$/i, '').trim() || title
}
