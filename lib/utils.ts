import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function formatYear(year: number): string {
  return year.toString()
}

export const CATEGORY_LABELS: Record<string, string> = {
  branding:   'Branding',
  rebranding: 'Rebranding',
  identity:   'Identity',
  naming:     'Naming',
  packaging:  'Packaging',
  'ui-ux':    'UI/UX',
  print:      'Print',
  motion:     'Motion',
  strategy:   'Strategy',
}

export const CATEGORY_LABELS_RU: Record<string, string> = {
  branding:   'Брендинг',
  rebranding: 'Ребрендинг',
  identity:   'Айдентика',
  naming:     'Нейминг',
  packaging:  'Упаковка',
  'ui-ux':    'UI/UX',
  print:      'Полиграфия',
  motion:     'Motion',
  strategy:   'Стратегия',
}

export const CATEGORY_LABELS_UZ: Record<string, string> = {
  branding:   'Brending',
  rebranding: 'Rebrending',
  identity:   'Firma uslubi',
  naming:     'Neyming',
  packaging:  'Qadoq',
  'ui-ux':    'UI/UX',
  print:      'Poligrafiya',
  motion:     'Motion',
  strategy:   'Strategiya',
}

export const VALID_CATEGORIES = Object.keys(CATEGORY_LABELS)

export function categoryLabel(slug: string, locale = 'en'): string {
  const map = locale === 'ru' ? CATEGORY_LABELS_RU : locale === 'uz' ? CATEGORY_LABELS_UZ : CATEGORY_LABELS
  return map[slug] ?? slug
}

/** The handle out of any way people write a Telegram contact: @name, name, t.me/name, a full link. */
const telegramHandle = (val: string) => val.trim().replace(/^(https?:\/\/)?(www\.)?(t|telegram)\.me\//i, '').replace(/^@/, '').replace(/\/+$/, '')

export function telegramHref(val: string): string {
  return val ? `https://t.me/${telegramHandle(val)}` : '#'
}

/**
 * A WhatsApp chat for a number written any way people write it
 * ("+998 99 722 70 70" → https://wa.me/998997227070: digits only, country
 * code first, as wa.me wants), or the link itself when one was given.
 */
export function whatsappHref(val: string): string {
  if (!val) return '#'
  if (/^https?:\/\//i.test(val)) return val
  return `https://wa.me/${val.replace(/\D/g, '')}`
}

/** The number to show for a WhatsApp setting: as written, or out of a wa.me link. */
export function whatsappDisplay(val: string): string {
  const fromLink = val.match(/wa\.me\/(\d+)/i)
  return fromLink ? `+${fromLink[1]}` : val
}

export function telegramDisplay(val: string): string {
  return val ? `@${telegramHandle(val)}` : ''
}

/** The Russian word for a count: pluralRu(5, 'страна', 'страны', 'стран') → 'стран'. */
export function pluralRu(n: number, one: string, few: string, many: string): string {
  const m10  = n % 10
  const m100 = n % 100
  if (m10 === 1 && m100 !== 11) return one
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few
  return many
}
