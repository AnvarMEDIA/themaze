import en from '@/messages/en.json'
import ru from '@/messages/ru.json'
import uz from '@/messages/uz.json'
import { pick, siteLocale, type SiteLocale } from './locale'
import { generalFaq, serviceContent, serviceQuestions, type ServiceFaq } from './serviceContent'
import { isServiceSlug } from './services'
import { categoryLabel } from './utils'

/**
 * The <title> and description the site has for its standing pages, before
 * anything is written over them in the panel (lib/pageMeta). The panel shows
 * them as what the page says now.
 *
 * Not here: projects and articles, which have fields of their own in their
 * forms, and the lists of a client or a tag, which are put together from a name.
 *
 * Server only: it carries the message files of all three languages.
 */
export interface OwnText { title: string; description: string }

const M = { en, ru, uz } as unknown as Record<SiteLocale, Record<string, Record<string, unknown>>>

/** Where a page's own title and description are in the message files. */
const SPACE: Record<string, string> = {
  '': 'hero', about: 'aboutPage', contact: 'contactPage', brief: 'brief', internship: 'internship',
  services: 'servicesPage', portfolio: 'portfolio', insights: 'insights',
}

export function categoryText(slug: string, locale: string): OwnText {
  const label = categoryLabel(slug, locale)
  return {
    title: pick(locale, {
      en: `${label} — Portfolio Work in Tashkent`,
      ru: `${label} — портфолио студии в Ташкенте`,
      uz: `${label} — Toshkentdagi studiya portfoliosi`,
    }),
    description: pick(locale, {
      en: `MAZE Studio ${label.toLowerCase()} case studies. A Tashkent-based branding studio working with brands across Uzbekistan and Central Asia.`,
      ru: `Кейсы MAZE Studio в категории «${label}». Брендинговая студия в Ташкенте, проекты для компаний Узбекистана и Центральной Азии.`,
      uz: `MAZE Studio keyslari: «${label}» yoʻnalishi. Toshkentdagi brending studiyasi Oʻzbekiston va Markaziy Osiyo kompaniyalari bilan ishlaydi.`,
    }),
  }
}

export function ownText(path: string, locale: string): OwnText | null {
  const l = siteLocale(locale), [first, second, third] = path.split('/')
  if (path in SPACE) {
    const m = M[l][SPACE[path]] as { metaTitle: string; metaDesc: string }
    return { title: m.metaTitle, description: m.metaDesc }
  }
  if (first === 'services' && !third && isServiceSlug(second)) {
    const { metaTitle, metaDescription } = serviceContent(l, second)
    return { title: metaTitle, description: metaDescription }
  }
  if (first === 'portfolio' && second === 'category' && third) return categoryText(third, l)
  if (first === 'legal' && second && !third) {
    const m = M[l].legal[second] as { title: string; description: string } | undefined
    return m ? { title: m.title, description: m.description } : null
  }
  return null
}

/** The questions the page has of its own, the one about the price left out: it is made from the price list. */
export function ownQuestions(path: string, locale: string): ServiceFaq[] {
  const [first, second] = path.split('/')
  if (path === 'services') return generalFaq(locale)
  if (first === 'services' && isServiceSlug(second)) return serviceQuestions(locale, second)
  return []
}
