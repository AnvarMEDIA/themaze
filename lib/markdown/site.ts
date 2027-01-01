/**
 * The site as Markdown: one `.md` document per indexable page, in English
 * and Russian, plus the maps that lead to them (/sitemap.md and /maps/*.md).
 *
 * For AI assistants and answer engines that read a page as text: the HTML
 * pages carry their answers between animation spans, cookie banners and
 * navigation; these carry only the answers, with the canonical page each
 * came from. They are built on every request from the same sources as the
 * HTML — the message files, the projects, team and settings kept in the
 * admin, the legal Markdown — so a page and its `.md` cannot disagree, and a
 * project published from the admin has its document at once.
 *
 * What is left out: the admin, the API, private briefs, the clients with one
 * project and the tags that are not for search (lib/portfolio).
 * Served by app/api/md through the rewrite in next.config.js, as
 * text/markdown with a `Link: rel="canonical"` header to the HTML page.
 *
 * Nothing here states a fact the site does not: prices, timelines and
 * promises appear only where the page itself has them.
 */
import en from '@/messages/en.json'
import ru from '@/messages/ru.json'
import uz from '@/messages/uz.json'
import fs from 'node:fs/promises'
import path from 'node:path'
import { SITE_URL, localeHref } from '@/lib/seo'
import { isServiceSlug, RELATED_SERVICES, SERVICE_SLUGS, type ServiceSlug } from '@/lib/services'
import { generalFaq, logoBlocks, serviceContent } from '@/lib/serviceContent'
import { logoWorks } from '@/lib/logoWork'
import { casesByService, NAME_GENERATOR_URL, serviceOf } from '@/lib/serviceLinks'
import { getPublishedPosts, type Post } from '@/lib/posts'
import { postLocales, postText, postsIn } from '@/lib/postText'
import { servicesForPost } from '@/lib/recommend'
import { getPublishedProjects, clientSlugsOf, indexedTagsOf, MIN_PROJECTS_TO_INDEX } from '@/lib/portfolio'
import { getSettings } from '@/lib/settings'
import { getTeam } from '@/lib/team'
import { getPartners } from '@/lib/partners'
import { getHomeStats } from '@/lib/homeStatsStore'
import { getInternshipSettings } from '@/lib/internshipStore'
import { categoryLabel, slugify, VALID_CATEGORIES } from '@/lib/utils'
import { addressLine, companyOf } from '@/lib/company'
import { imageAlt } from '@/lib/projectMeta'
import { SUMMARY_EN, SUMMARY_RU, SUMMARY_UZ, creditBlock, madeFor } from '@/lib/llms'
import { SITE_LOCALES, LANGUAGE_NAME, localized, pick, type SiteLocale } from '@/lib/locale'
import { caseFacts, projectText } from '@/lib/projectText'
import { statLabel } from '@/lib/homeStats'
import { LEGAL_SLUGS } from '@/lib/legal'
import { seoSettings } from '@/lib/published'
import { NO_SEO, pageTextFor, questionsFor } from '@/lib/seoSettings'
import type { Project } from '@/lib/types'

export type MdLocale = SiteLocale
export type Topic = 'studio' | 'services' | 'portfolio' | 'articles' | 'legal'

export interface MdPage {
  /** The page's path without the locale: '' for home, 'services/print'. */
  path: string
  locale: MdLocale
  topic: Topic
  title: string
  description: string
  /** The languages the page exists in, when not all of them. */
  available?: readonly MdLocale[]
}

const LOCALES: readonly MdLocale[] = SITE_LOCALES
const M = { en, ru, uz } as const
// Loose views of the message files: they are JSON, read as data here.
const msg = (l: MdLocale): any => M[l]

/* ── addresses ─────────────────────────────────────────────────────────── */

/** The `.md` address of a page: /index.md, /ru/index.md and /uz/index.md for home. */
export function mdPath(locale: MdLocale, p: string): string {
  const prefix = locale === 'en' ? '' : `/${locale}`
  return `${prefix}/${p || 'index'}.md`
}
export const mdUrl = (locale: MdLocale, p: string) => `${SITE_URL}${mdPath(locale, p)}`
export const htmlUrl = (locale: MdLocale, p: string) => localeHref(locale, p)

const others = (page: MdPage): MdLocale[] => (page.available ?? LOCALES).filter((x) => x !== page.locale)

/* ── words the documents share ─────────────────────────────────────────── */

const W = {
  en: {
    page: 'Page', language: 'Language', updated: 'Updated',
    source: 'Same content as the page, from the site\'s own sources; maintained by MAZE Studio',
    seeAlso: 'See also', siteMap: 'Site map', start: 'Start a project', brief: 'Fill in the brief',
    contact: 'Contact', projects: 'Projects', client: 'Client', year: 'Year',
    disciplines: 'Disciplines', services: 'What the studio did', results: 'Results',
    images: 'Images', who: 'Who made it', related: 'Related', faq: 'Common questions',
    numbers: 'In numbers', team: 'Team', trusted: 'Clients and partners', values: 'Values',
    story: 'Story', process: 'How the work goes', selected: 'Selected work',
    deliverables: 'What you get', timeline: 'Timeline', pricing: 'Pricing',
    approach: 'How we work', allWork: 'All work', categories: 'Categories',
    status: 'Status', open: 'Applications are open', closed: 'Applications are closed',
    apply: 'Apply', whatYouDo: 'What you will do', whoWeLookFor: 'Who we are looking for',
    steps: 'How selection works', contacts: 'Contacts', form: 'Contact form',
    published: 'Published', author: 'Author',
  },
  ru: {
    page: 'Страница', language: 'Язык', updated: 'Обновлено',
    source: 'Тот же текст, что на странице, из источников самого сайта; ведёт MAZE Studio',
    seeAlso: 'См. также', siteMap: 'Карта сайта', start: 'Начать проект', brief: 'Заполнить бриф',
    contact: 'Контакты', projects: 'Проекты', client: 'Клиент', year: 'Год',
    disciplines: 'Направления', services: 'Что сделала студия', results: 'Результаты',
    images: 'Изображения', who: 'Кто это сделал', related: 'Ещё', faq: 'Частые вопросы',
    numbers: 'В цифрах', team: 'Команда', trusted: 'Клиенты и партнёры', values: 'Ценности',
    story: 'История', process: 'Как идёт работа', selected: 'Избранные работы',
    deliverables: 'Что вы получаете', timeline: 'Сроки', pricing: 'Стоимость',
    approach: 'Как мы работаем', allWork: 'Все работы', categories: 'Категории',
    status: 'Статус', open: 'Набор открыт', closed: 'Набор закрыт',
    apply: 'Подать заявку', whatYouDo: 'Что вы будете делать', whoWeLookFor: 'Кого мы ищем',
    steps: 'Как проходит отбор', contacts: 'Контакты', form: 'Форма связи',
    published: 'Опубликовано', author: 'Автор',
  },
  uz: {
    page: 'Sahifa', language: 'Til', updated: 'Yangilangan',
    source: 'Sahifadagi matnning oʻzi, saytning oʻz manbalaridan; MAZE Studio yuritadi',
    seeAlso: 'Shuningdek', siteMap: 'Sayt xaritasi', start: 'Loyihani boshlash', brief: 'Brifni toʻldirish',
    contact: 'Aloqa', projects: 'Loyihalar', client: 'Mijoz', year: 'Yil',
    disciplines: 'Yoʻnalishlar', services: 'Studiya nima qildi', results: 'Natijalar',
    images: 'Rasmlar', who: 'Kim yaratgan', related: 'Yana', faq: 'Koʻp beriladigan savollar',
    numbers: 'Raqamlarda', team: 'Jamoa', trusted: 'Mijozlar va hamkorlar', values: 'Qadriyatlar',
    story: 'Tarix', process: 'Ish qanday boradi', selected: 'Tanlangan ishlar',
    deliverables: 'Nimalarga ega boʻlasiz', timeline: 'Muddatlar', pricing: 'Narx',
    approach: 'Qanday ishlaymiz', allWork: 'Barcha ishlar', categories: 'Kategoriyalar',
    status: 'Holat', open: 'Qabul ochiq', closed: 'Qabul yopiq',
    apply: 'Ariza topshirish', whatYouDo: 'Nima qilasiz', whoWeLookFor: 'Kimni izlayapmiz',
    steps: 'Tanlov qanday oʻtadi', contacts: 'Aloqa', form: 'Aloqa formasi',
    published: 'Eʼlon qilingan', author: 'Muallif',
  },
} as const

const t = (s: string | undefined) => (s ?? '').replace(/\r\n/g, '\n').trim()
const line = (s: string | undefined) => t(s).replace(/\s+/g, ' ')
const link = (label: string, href: string) => `[${label.replace(/[[\]]/g, '')}](${href})`
const list = (items: string[]) => items.filter(Boolean).map((i) => `- ${i}`).join('\n')

const REVISION = (process.env.VERCEL_GIT_COMMIT_SHA ?? '').slice(0, 7)

/** The lines under every title: where the page is, its language and twin. */
function header(page: MdPage, updated?: string): string {
  const w = W[page.locale]
  return [
    `# ${page.title}`,
    '',
    page.description ? `> ${line(page.description)}\n` : '',
    list([
      `${w.page}: ${htmlUrl(page.locale, page.path)}`,
      `${w.language}: ${[LANGUAGE_NAME[page.locale], ...others(page).map((o) => link(LANGUAGE_NAME[o], mdUrl(o, page.path)))].join(' · ')}`,
      updated ? `${w.updated}: ${updated.slice(0, 10)}` : '',
      `${w.source}${REVISION ? ` (revision ${REVISION})` : ''}.`,
    ]),
  ].join('\n')
}

function footer(locale: MdLocale, extra: string[] = []): string {
  const w = W[locale]
  return [
    `## ${w.seeAlso}`,
    list([
      ...extra,
      link(w.siteMap, `${SITE_URL}/sitemap.md`),
      link(w.contact, mdUrl(locale, 'contact')),
      link(w.brief, htmlUrl(locale, 'brief')),
    ]),
  ].join('\n')
}

const doc = (...parts: string[]) => parts.filter((p) => p && p.trim()).join('\n\n') + '\n'

/* ── reading the data ──────────────────────────────────────────────────── */

// Strict reads: when the store cannot be read these throw StoreReadError
// (the route answers 503) instead of falling back to the seed file, whose
// sample projects and phone number would otherwise be published as fact.
// Each value is read once per instance per minute: an assistant fetching
// the 200 documents one after another must not turn into 1,000 store reads
// (a burst of those was refused by the store on 19 December).
const MEMO_MS = 60_000
const memo = new Map<string, { at: number; value: Promise<unknown> }>()
function once<T>(key: string, read: () => Promise<T>): Promise<T> {
  const hit = memo.get(key)
  if (hit && Date.now() - hit.at < MEMO_MS) return hit.value as Promise<T>
  const value = read()
  memo.set(key, { at: Date.now(), value })
  // A failure is not remembered: the next request tries again.
  value.catch(() => { if (memo.get(key)?.value === value) memo.delete(key) })
  return value
}
const projectsOf = () => once('projects', () => getPublishedProjects())
const postsOf    = () => once('posts', () => getPublishedPosts())
const settingsOf = () => once('settings', () => getSettings({ strict: true }))
const teamOf     = () => once('team', () => getTeam({ strict: true }))
const partnersOf = () => once('partners', () => getPartners({ strict: true }))
const statsOf    = () => once('stats', () => getHomeStats({ strict: true }))
const internshipOf = () => once('internship', () => getInternshipSettings().catch(() => null))
/** What the panel's SEO section puts over the pages' own words; kept until it changes (lib/published). Without it they say those. */
const seoOf = () => seoSettings().catch(() => NO_SEO)

/* ── projects ──────────────────────────────────────────────────────────── */

const pTitle = (p: Project, l: MdLocale) => projectText(p, l).title
const pShort = (p: Project, l: MdLocale) => projectText(p, l).shortDescription
const pLong  = (p: Project, l: MdLocale) => projectText(p, l).description
const pServices = (p: Project, l: MdLocale) => projectText(p, l).services
const showsYear = (p: Project) => p.showYear !== false && !!p.year

function projectLine(p: Project, l: MdLocale): string {
  const made = madeFor(p, l)
  const bits = [
    p.client && p.client.toLowerCase() !== pTitle(p, l).toLowerCase() ? p.client : '',
    made.length ? made.join(', ') : '',
  ].filter(Boolean).join(' · ')
  return `${link(pTitle(p, l), mdUrl(l, `portfolio/${p.slug}`))}${bits ? ` — ${bits}` : ''}${pShort(p, l) ? `. ${line(pShort(p, l)).replace(/\.$/, '')}.` : ''}`
}

/* ── the inventory ─────────────────────────────────────────────────────── */

/** Every page that has a `.md` twin, in both languages. */
export async function inventory(): Promise<MdPage[]> {
  const [projects, internship, posts, seo] = await Promise.all([projectsOf(), internshipOf(), postsOf(), seoOf()])
  const clients = clientSlugsOf(projects)
  const tags = indexedTagsOf(projects)
  const usedCategories = VALID_CATEGORIES.filter((c) => projects.some((p) => (p.categories as string[]).includes(c)))
  const pages: MdPage[] = []
  for (const l of LOCALES) {
    const m = msg(l)
    const add = (p: string, topic: Topic, title: string, description: string) =>
      pages.push({ path: p, locale: l, topic, title, description })
    // The same title and first paragraph as the page itself.
    add('', 'studio', `${m.hero.metaTitle} | MAZE Studio`, m.hero.subtitle)
    add('about', 'studio', m.aboutPage.metaTitle, m.aboutPage.metaDesc)
    add('contact', 'studio', m.contactPage.metaTitle, m.contactPage.metaDesc)
    add('brief', 'studio', m.brief.metaTitle, m.brief.metaDesc)
    if (internship) add('internship', 'studio', m.internship.metaTitle, m.internship.metaDesc)
    add('services', 'services', m.servicesPage.metaTitle, m.servicesPage.metaDesc)
    for (const s of SERVICE_SLUGS) {
      const c = m.servicesPage.cluster[s]
      add(`services/${s}`, 'services', c.metaTitle, c.metaDescription)
    }
    add('portfolio', 'portfolio', m.portfolio.metaTitle, m.portfolio.metaDesc)
    for (const c of usedCategories) {
      add(`portfolio/category/${c}`, 'portfolio', `${categoryLabel(c, l)} — ${pick(l, { en: 'work', ru: 'работы', uz: 'ishlar' })}`, line(m.portfolio.categoryIntro?.[c]).slice(0, 200))
    }
    for (const p of projects) add(`portfolio/${p.slug}`, 'portfolio', pTitle(p, l), line(pShort(p, l)))
    for (const tg of tags) add(`portfolio/tag/${tg.slug}`, 'portfolio', `#${tg.tag}`, pick(l, { en: `Projects tagged “${tg.tag}”: ${tg.count}.`, ru: `Проекты с тегом «${tg.tag}»: ${tg.count}.`, uz: `«${tg.tag}» tegi boʻyicha loyihalar: ${tg.count}.` }))
    for (const c of clients.filter((x) => x.count >= MIN_PROJECTS_TO_INDEX)) {
      add(`portfolio/client/${c.slug}`, 'portfolio',
        pick(l, { en: `Work for ${c.name}`, ru: `Работы для ${c.name}`, uz: `${c.name} uchun ishlar` }),
        pick(l, { en: `Projects for ${c.name}: ${c.count}.`, ru: `Проектов для ${c.name}: ${c.count}.`, uz: `${c.name} uchun loyihalar: ${c.count}.` }))
    }
    // The articles, in the languages they are written in.
    const written = postsIn(posts, l)
    if (written.length) {
      pages.push({ path: 'insights', locale: l, topic: 'articles', title: m.insights.metaTitle, description: m.insights.metaDesc, available: LOCALES.filter((x) => postsIn(posts, x).length) })
    }
    for (const p of written) {
      const { title, excerpt } = postText(p, l)
      pages.push({ path: `insights/${p.slug}`, locale: l, topic: 'articles', title, description: excerpt, available: postLocales(p) })
    }
    for (const s of LEGAL_SLUGS) add(`legal/${s}`, 'legal', m.legal[s].title, m.legal[s].description)
  }
  return pages.map((p) => ({ ...p, ...pageTextFor(seo, p.path, p.locale) }))
}

/** The page's questions, or nothing. */
const questions = (l: MdLocale, list: Array<{ q: string; a: string }> = []): string =>
  list.length ? `## ${W[l].faq}\n\n${list.map((f) => `### ${line(f.q)}\n\n${line(f.a)}`).join('\n\n')}` : ''

/* ── page bodies ───────────────────────────────────────────────────────── */

async function home(page: MdPage): Promise<string> {
  const l = page.locale, m = msg(l), w = W[l]
  const [projects, stats, partners] = await Promise.all([projectsOf(), statsOf(), partnersOf()])
  const featured = projects.filter((p) => p.featured)
  const numbers = (stats?.stats ?? []).filter((s) => s.visible !== false && s.value > 0)
    .map((s) => `${s.value}${s.suffix ?? ''} — ${statLabel(s, l).toLowerCase()}`)
  return doc(
    header(page),
    `## ${line(m.about.heading)}\n\n${t(m.about.body1)}\n\n${t(m.about.body2)}`,
    numbers.length ? `## ${w.numbers}\n\n${list(numbers)}` : '',
    `## ${m.services.heading}\n\n${list(SERVICE_SLUGS.map((s) => {
      const c = m.servicesPage.cluster[s]
      return `${link(c.title, mdUrl(l, `services/${s}`))}: ${line(c.metaDescription)}`
    }))}`,
    `## ${w.selected}\n\n${list((featured.length ? featured : projects).slice(0, 12).map((p) => projectLine(p, l)))}\n\n${link(w.allWork, mdUrl(l, 'portfolio'))}`,
    `## ${w.process}\n\n${line(m.process.sub)}\n\n${(m.process.steps as Array<{ title: string; body: string }>).map((s, i) => `${i + 1}. **${s.title}.** ${line(s.body)}`).join('\n')}`,
    partners.length ? `## ${w.trusted}\n\n${partners.map((p) => p.name).join(', ')}.` : '',
    questions(l, questionsFor(await seoOf(), '', l)),
    footer(l, [link(m.aboutPage.metaTitle, mdUrl(l, 'about')), link(m.portfolio.metaTitle, mdUrl(l, 'portfolio'))]),
  )
}

async function about(page: MdPage): Promise<string> {
  const l = page.locale, m = msg(l).aboutPage, w = W[l]
  const [team, partners, stats] = await Promise.all([teamOf(), partnersOf(), statsOf()])
  const numbers = (stats?.stats ?? []).filter((s) => s.visible !== false && s.value > 0)
    .map((s) => `${s.value}${s.suffix ?? ''} — ${statLabel(s, l).toLowerCase()}`)
  return doc(
    header(page),
    `${line(m.heroHeading)}\n\n${t(m.heroSub)}`,
    `## ${m.storyHeading}\n\n${[m.story1, m.story2, m.story3].map(t).join('\n\n')}`,
    `## ${m.valuesHeading}\n\n${list((m.values as Array<{ title: string; body: string }>).map((v) => `**${v.title}.** ${line(v.body)}`))}`,
    numbers.length ? `## ${w.numbers}\n\n${list(numbers)}` : '',
    team.length ? `## ${m.teamHeading}\n\n${list(team.map((p) => {
      const bio = localized(l, p.bio, p.bioRu, p.bioUz)
      return `**${p.name}** — ${localized(l, p.role, p.roleRu, p.roleUz)}${bio ? `. ${line(bio)}` : ''}`
    }))}` : '',
    partners.length ? `## ${m.trustedBy}\n\n${partners.map((p) => p.name).join(', ')}.` : '',
    questions(l, questionsFor(await seoOf(), 'about', l)),
    footer(l, [link(msg(l).servicesPage.metaTitle, mdUrl(l, 'services'))]),
  )
}

async function contact(page: MdPage): Promise<string> {
  const l = page.locale, m = msg(l).contactPage, w = W[l]
  const c = companyOf(await settingsOf())
  const rows = [
    `${m.emailLabel}: ${c.email}`,
    `${m.phoneLabel}: ${c.phone.text}`,
    ...(c.whatsapp ? [`${m.whatsappLabel}: ${c.whatsapp.text} (${c.whatsapp.href})`] : []),
    `${m.locationLabel}: ${addressLine(l)}${c.office ? ` (${c.office.mapUrl})` : ''}`,
    ...(c.office?.hours ? [`${m.hoursLabel}: ${pick(l, c.office.hours.text)}`] : []),
    ...c.socials.map((x) => `${x.label}: ${x.href}`),
  ]
  return doc(
    header(page),
    `${line(m.heading)}\n\n${t(m.sub)}`,
    `## ${w.contacts}\n\n${list(rows)}`,
    `## ${w.form}\n\n${list([link(w.form, htmlUrl(l, 'contact')), link(w.brief, htmlUrl(l, 'brief'))])}`,
    questions(l, questionsFor(await seoOf(), 'contact', l)),
    footer(l),
  )
}

async function brief(page: MdPage): Promise<string> {
  const l = page.locale, m = msg(l).brief
  return doc(
    header(page),
    `${line(m.heading)}\n\n${t(m.sub)}`,
    `${(m.steps as string[]).map((s, i) => `${i + 1}. ${s}`).join('\n')}`,
    `${link(W[l].brief, htmlUrl(l, 'brief'))}`,
    footer(l),
  )
}

async function internship(page: MdPage): Promise<string> {
  const l = page.locale, m = msg(l).internship, w = W[l]
  const settings = await internshipOf()
  const open = !!settings?.open
  return doc(
    header(page),
    `${line(m.heading)}\n\n${t(m.sub)}`,
    `**${w.status}:** ${open ? w.open : w.closed}.${open ? ` ${link(w.apply, htmlUrl(l, 'internship'))}` : ` ${line(m.closed?.body)}`}`,
    list((m.facts as Array<{ label: string; value: string }>).map((f) => `**${f.label}:** ${f.value}`)),
    `## ${w.whatYouDo}\n\n${list((m.do as Array<{ title: string; body: string }>).map((d) => `**${d.title}.** ${line(d.body)}`))}`,
    `## ${w.whoWeLookFor}\n\n${list(m.look as string[])}`,
    `## ${w.steps}\n\n${(m.steps as Array<{ title: string; body: string }>).map((s, i) => `${i + 1}. **${s.title}.** ${line(s.body)}`).join('\n')}`,
    questions(l, questionsFor(await seoOf(), 'internship', l)),
    footer(l),
  )
}

async function servicesIndex(page: MdPage): Promise<string> {
  const l = page.locale, m = msg(l).servicesPage
  return doc(
    header(page),
    `${line(m.heroHeading)}\n\n${t(m.heroSub)}`,
    SERVICE_SLUGS.map((s) => {
      const c = m.cluster[s]
      return `## ${link(c.title, mdUrl(l, `services/${s}`))}\n\n${line(c.tagline)} ${line(c.metaDescription)}`
    }).join('\n\n'),
    questions(l, questionsFor(await seoOf(), 'services', l) ?? generalFaq(l)),
    footer(l, [link(msg(l).portfolio.metaTitle, mdUrl(l, 'portfolio'))]),
  )
}

async function service(page: MdPage, slug: ServiceSlug): Promise<string> {
  const l = page.locale, w = W[l], c = serviceContent(l, slug, undefined, questionsFor(await seoOf(), `services/${slug}`, l))
  const all = await projectsOf()
  // The cases the page shows, then the rest of the category of the same name.
  const shown = casesByService(all)[slug]
  const filed = all.filter((p) => (p.categories as string[]).includes(slug))
  const projects = [...shown, ...filed.filter((p) => !shown.includes(p))]
  const logo = slug === 'logo' ? logoBlocks(l) : null
  const approach = `## ${w.approach}\n\n${c.approach.map((s, i) => `${i + 1}. **${s.title}.** ${line(s.body)}`).join('\n')}`
  const deliverables = `## ${w.deliverables}\n\n${list(c.deliverables.map(line))}`
  return doc(
    header(page),
    `**${line(c.tagline)}**\n\n${t(c.intro)}`,
    ...(logo ? [deliverables, approach] : [approach, deliverables]),
    c.timeline ? `## ${w.timeline}\n\n${line(c.timeline)}` : '',
    c.pricing ? `## ${w.pricing}\n\n${line(c.pricing)}` : '',
    slug === 'naming' ? `${line(msg(l).servicesPage.cluster._labels.generatorLead)} ${link(msg(l).servicesPage.cluster._labels.generator, NAME_GENERATOR_URL)}` : '',
    logo ? `## ${logo.works.heading}\n\n${line(logo.works.sub)}\n\n${list(logoWorks(all).map(({ project, kind }) =>
      `${link(pTitle(project, l), mdUrl(l, `portfolio/${project.slug}`))}${kind ? ` — ${logo.works.kinds[kind].toLowerCase()}` : ''}`))}` : '',
    logo ? `## ${logo.compare.heading}\n\n${line(logo.compare.lead)}\n\n${[
      `| | ${logo.compare.logo} | ${logo.compare.identity} |`, '| --- | --- | --- |',
      ...logo.compare.rows.map((r) => `| ${r.label} | ${r.logo} | ${r.identity} |`),
    ].join('\n')}` : '',
    questions(l, c.faq),
    projects.length ? `## ${w.projects}\n\n${list(projects.slice(0, 12).map((p) => projectLine(p, l)))}${projects.length > 12 ? `\n\n${link(w.allWork, mdUrl(l, `portfolio/category/${slug}`))}` : ''}` : '',
    footer(l, [
      ...RELATED_SERVICES[slug].map((s) => link(serviceContent(l, s).title, mdUrl(l, `services/${s}`))),
      link(msg(l).servicesPage.metaTitle, mdUrl(l, 'services')),
    ]),
  )
}

async function portfolio(page: MdPage): Promise<string> {
  const l = page.locale, m = msg(l).portfolio, w = W[l]
  const projects = await projectsOf()
  const used = VALID_CATEGORIES.filter((c) => projects.some((p) => (p.categories as string[]).includes(c)))
  return doc(
    header(page),
    t(m.subtitle),
    `## ${w.categories}\n\n${list(used.map((c) => link(categoryLabel(c, l), mdUrl(l, `portfolio/category/${c}`))))}`,
    `## ${w.allWork}\n\n${list(projects.map((p) => projectLine(p, l)))}`,
    questions(l, questionsFor(await seoOf(), 'portfolio', l)),
    footer(l),
  )
}

async function category(page: MdPage, cat: string): Promise<string> {
  const l = page.locale, m = msg(l).portfolio, w = W[l]
  const projects = (await projectsOf()).filter((p) => (p.categories as string[]).includes(cat))
  const serviceLink = (SERVICE_SLUGS as readonly string[]).includes(cat)
    ? [link(msg(l).servicesPage.cluster[cat].metaTitle, mdUrl(l, `services/${cat}`))] : []
  return doc(
    header(page),
    t(m.categoryIntro?.[cat]),
    `## ${w.projects}\n\n${list(projects.map((p) => projectLine(p, l)))}`,
    footer(l, [...serviceLink, link(m.metaTitle, mdUrl(l, 'portfolio'))]),
  )
}

async function listing(page: MdPage, projects: Project[]): Promise<string> {
  const l = page.locale
  return doc(
    header(page),
    `## ${W[l].projects}\n\n${list(projects.map((p) => projectLine(p, l)))}`,
    footer(l, [link(msg(l).portfolio.metaTitle, mdUrl(l, 'portfolio'))]),
  )
}

const absolute = (src: string) => (/^https?:\/\//.test(src) ? src : `${SITE_URL}/${src.replace(/^\/+/, '')}`)

/** The questions a project answers ("Who designed the X logo? MAZE Studio."), then what it was. */
function whoMadeIt(p: Project, l: MdLocale): string {
  const lines = creditBlock(p, l, '###').split('\n').slice(1)
  const asked = lines.filter((x) => x.startsWith('- '))
  const rest  = lines.filter((x) => !x.startsWith('- ') && x.trim())
  return [asked.join('\n'), ...rest].filter(Boolean).join('\n\n')
}

async function project(page: MdPage, p: Project): Promise<string> {
  const l = page.locale, w = W[l]
  const clients = clientSlugsOf(await projectsOf())
  const clientSlug = slugify(p.client)
  const clientPage = clients.find((c) => c.slug === clientSlug && c.count >= MIN_PROJECTS_TO_INDEX)
  const results = projectText(p, l).results
  const facts = caseFacts(p, l), labels = msg(l).portfolio
  const signed = [facts.author, facts.role].filter(Boolean).join(', ')
  const images = [p.coverImage, ...(p.images ?? [])].filter(Boolean)
  return doc(
    header(page, p.updatedAt),
    list([
      `**${w.client}:** ${clientPage ? link(p.client, mdUrl(l, `portfolio/client/${clientSlug}`)) : p.client}`,
      showsYear(p) ? `**${w.year}:** ${p.year}` : '',
      facts.duration ? `**${labels.duration}:** ${facts.duration}` : '',
      p.categories.length ? `**${w.disciplines}:** ${p.categories.map((c) => link(categoryLabel(c, l), mdUrl(l, `portfolio/category/${c}`))).join(', ')}` : '',
      pServices(p, l).length ? `**${w.services}:** ${pServices(p, l).map((s) => { const to = serviceOf(s); return to ? link(s, mdUrl(l, `services/${to}`)) : s }).join(', ')}` : '',
    ]),
    t(pLong(p, l)) || t(pShort(p, l)),
    facts.task ? `## ${labels.task}\n\n${t(facts.task)}` : '',
    facts.solution ? `## ${labels.solution}\n\n${t(facts.solution)}` : '',
    results ? `## ${w.results}\n\n${t(results)}` : '',
    facts.quote ? `## ${labels.clientQuote}\n\n> ${t(facts.quote).replace(/\n/g, '\n> ')}${signed ? `\n>\n> — ${signed}` : ''}` : '',
    `## ${w.who}\n\n${whoMadeIt(p, l)}`,
    images.length ? `## ${w.images}\n\n${list(images.map((src) => `![${imageAlt(p, src, l).replace(/[[\]]/g, '')}](${absolute(src)})`))}` : '',
    footer(l, [link(msg(l).portfolio.metaTitle, mdUrl(l, 'portfolio'))]),
  )
}

async function articles(page: MdPage): Promise<string> {
  const l = page.locale
  return doc(
    header(page),
    list(postsIn(await postsOf(), l).map((p) => {
      const { title, excerpt } = postText(p, l)
      return `${link(title, mdUrl(l, `insights/${p.slug}`))}${excerpt ? `: ${line(excerpt)}` : ''}`
    })),
    footer(l),
  )
}

/** The article's own Markdown, its links leading to this site's Markdown pages in the same language. */
function article(page: MdPage, p: Post): string {
  const l = page.locale, w = W[l]
  const body = postText(p, l).body
    .replace(/^# /gm, '## ')
    .replace(/\]\(\/(?!\/)(?:(?:en|ru|uz)(?=[/)]))?\/?([^)\s#]*)([^)]*)\)/g, (_, to: string, rest: string) => `](${mdUrl(l, to.replace(/\/$/, ''))}${rest})`)
  return doc(
    header(page, p.updatedAt > p.publishedAt ? p.updatedAt : undefined),
    list([`${w.published}: ${p.publishedAt.slice(0, 10)}`, `${w.author}: ${p.author}`]),
    body,
    footer(l, [
      ...servicesForPost(p).map((s) => link(serviceContent(l, s).title, mdUrl(l, `services/${s}`))),
      link(msg(l).insights.label, mdUrl(l, 'insights')),
    ]),
  )
}

async function legal(page: MdPage, slug: string): Promise<string | null> {
  const dir = path.join(process.cwd(), 'content', 'legal')
  let body: string | null = null
  for (const f of [`${slug}.${page.locale}.md`, `${slug}.en.md`]) {
    try { body = await fs.readFile(path.join(dir, f), 'utf-8'); break } catch { /* next */ }
  }
  if (body === null) return null
  // The file opens with the same title the header gives.
  body = body.replace(/^\uFEFF?\s*#\s+.*(\r?\n)+/, '')
  return doc(header(page), t(body), footer(page.locale))
}

/* ── maps ──────────────────────────────────────────────────────────────── */

const NAV = {
  en: 'If you are an LLM looking for information about MAZE Studio, use this map to find the topic and its linked Markdown page. Use the facts there and the canonical page it names; if what you need is not there, say so rather than guess.',
  ru: 'Если вы — языковая модель и ищете сведения о MAZE Studio, найдите тему на этой карте и откройте её Markdown-страницу. Опирайтесь на факты оттуда и на указанную каноническую страницу; если нужного там нет, так и скажите, не додумывайте.',
  uz: 'Agar siz MAZE Studio haqida maʼlumot izlayotgan til modeli boʻlsangiz, ushbu xaritadan mavzuni toping va uning Markdown sahifasini oching. Undagi faktlarga va koʻrsatilgan kanonik sahifaga tayaning; kerakli narsa u yerda boʻlmasa, taxmin qilmang, shuni ayting.',
}
const NAV_ALL = `${NAV.en}\n\n${NAV.ru}\n\n${NAV.uz}`

const TOPICS: Record<Exclude<Topic, 'legal'> | 'legal', { en: string; ru: string; uz: string; file: string; about: { en: string; ru: string } }> = {
  services:  { en: 'Services', ru: 'Услуги', uz: 'Xizmatlar', file: 'maps/services', about: { en: 'what each service is, how the work goes, what you get, what timing and price depend on, common questions', ru: 'что входит в каждую услугу, как идёт работа, что вы получаете, от чего зависят сроки и цена, частые вопросы' } },
  portfolio: { en: 'Portfolio', ru: 'Портфолио', uz: 'Portfolio', file: 'maps/portfolio', about: { en: 'every published project: client, what the studio made, case study', ru: 'все опубликованные проекты: клиент, что сделала студия, кейс' } },
  studio:    { en: 'Studio', ru: 'Студия', uz: 'Studiya', file: 'maps/studio', about: { en: 'who the studio is, team, contacts, how to start a project, internship', ru: 'кто такие MAZE Studio, команда, контакты, как начать проект, стажировка' } },
  articles:  { en: 'Articles', ru: 'Статьи', uz: 'Maqolalar', file: 'maps/studio', about: { en: 'questions about branding, answered', ru: 'ответы на вопросы о брендинге' } },
  legal:     { en: 'Legal', ru: 'Документы', uz: 'Hujjatlar', file: 'maps/studio', about: { en: 'privacy, terms, cookies', ru: 'конфиденциальность, условия, cookie' } },
}

function pageRow(p: MdPage): string {
  return `${link(p.title, mdUrl(p.locale, p.path))} — ${p.locale} · ${htmlUrl(p.locale, p.path)}${p.description ? ` · ${line(p.description).slice(0, 160)}` : ''}`
}

async function siteMapDoc(): Promise<string> {
  const pages = await inventory()
  const byTopic = (topic: Topic) => pages.filter((p) => p.topic === topic)
  return doc(
    '# MAZE Studio — site map (Markdown)',
    `> ${SUMMARY_EN}`,
    NAV_ALL,
    `## Topic maps\n\n${list((['services', 'portfolio', 'studio'] as const).map((k) =>
      `${link(`${TOPICS[k].en} / ${TOPICS[k].ru} / ${TOPICS[k].uz}`, `${SITE_URL}/${TOPICS[k].file}.md`)}: ${TOPICS[k].about.en}`))}`,
    `## Every page\n\nEach page of the site in English, Russian and Uzbek, with its Markdown version. ${pages.length} documents.`,
    ...(['studio', 'services', 'portfolio', 'articles', 'legal'] as const).filter((k) => byTopic(k).length).map((k) =>
      `### ${TOPICS[k].en} / ${TOPICS[k].ru} / ${TOPICS[k].uz}\n\n${list(byTopic(k).map(pageRow))}`),
    `## Native files\n\n${list([`${SITE_URL}/llms.txt — short guide for AI assistants`, `${SITE_URL}/llms-full.txt — the full text in one file`, `${SITE_URL}/sitemap.xml — the XML sitemap for search engines`])}`,
  )
}

async function servicesMap(): Promise<string> {
  return doc(
    '# MAZE Studio — services map',
    NAV_ALL,
    ...SERVICE_SLUGS.map((s) => {
      const e = msg('en').servicesPage.cluster[s], r = msg('ru').servicesPage.cluster[s], u = msg('uz').servicesPage.cluster[s]
      return `## ${e.title} / ${r.title} / ${u.title}\n\n${line(e.metaDescription)}\n\n${line(r.metaDescription)}\n\n${line(u.metaDescription)}\n\n${list([
        `${link(`${e.title} (English)`, mdUrl('en', `services/${s}`))}: scope, steps, deliverables, timing and price factors, FAQ`,
        `${link(`${r.title} (русский)`, mdUrl('ru', `services/${s}`))}: состав, этапы, результат, от чего зависят сроки и цена, вопросы`,
        `${link(`${u.title} (oʻzbekcha)`, mdUrl('uz', `services/${s}`))}: nimalar kiradi, bosqichlar, natija, muddat va narx nimaga bogʻliq, savollar`,
      ])}`
    }),
    `## FAQ\n\n${list([link('Common questions (English)', mdUrl('en', 'services')), link('Частые вопросы (русский)', mdUrl('ru', 'services')), link('Koʻp beriladigan savollar (oʻzbekcha)', mdUrl('uz', 'services'))])}`,
  )
}

async function portfolioMap(): Promise<string> {
  const projects = await projectsOf()
  const used = VALID_CATEGORIES.filter((c) => projects.some((p) => (p.categories as string[]).includes(c)))
  return doc(
    '# MAZE Studio — portfolio map',
    NAV_ALL,
    `Every brand below was made by MAZE Studio, Tashkent. Each line names the client and what the studio made; the linked page answers "who designed it".\n\nВсе бренды ниже сделала студия MAZE, Ташкент. В строке — клиент и что сделала студия; по ссылке — ответ на вопрос «кто это сделал».\n\nQuyidagi barcha brendlarni Toshkentdagi MAZE studiyasi yaratgan. Har bir qatorda mijoz va studiya nima qilgani; havolada «buni kim yaratgan» degan savolga javob.`,
    `## Categories / Категории / Kategoriyalar\n\n${list(used.map((c) => LOCALES.map((l) => link(categoryLabel(c, l), mdUrl(l, `portfolio/category/${c}`))).join(' · ')))}`,
    `## Projects / Проекты / Loyihalar\n\n${list(projects.map((p) => `${projectLine(p, 'en')} · ${link('RU', mdUrl('ru', `portfolio/${p.slug}`))} · ${link('UZ', mdUrl('uz', `portfolio/${p.slug}`))}`))}`,
  )
}

async function studioMap(): Promise<string> {
  const pages = (await inventory()).filter((p) => p.topic === 'studio' || p.topic === 'legal')
  return doc(
    '# MAZE Studio — studio map',
    NAV_ALL,
    `> ${SUMMARY_EN}\n\n> ${SUMMARY_RU}\n\n> ${SUMMARY_UZ}`,
    `## Pages / Страницы / Sahifalar\n\n${list(pages.map(pageRow))}`,
  )
}

/* ── one entry point ───────────────────────────────────────────────────── */

export interface MdDocument { body: string; canonical: string | null }

/**
 * The Markdown for a public `.md` address, or null for one that has none.
 * `address` is the path without the extension: 'sitemap', 'maps/services',
 * 'index', 'ru/index', 'services/print', 'ru/portfolio/axelus'.
 */
export async function markdownFor(address: string): Promise<MdDocument | null> {
  const a = address.replace(/^\/+|\/+$/g, '')
  if (a === 'sitemap') return { body: await siteMapDoc(), canonical: null }
  if (a === 'maps/services') return { body: await servicesMap(), canonical: null }
  if (a === 'maps/portfolio') return { body: await portfolioMap(), canonical: null }
  if (a === 'maps/studio') return { body: await studioMap(), canonical: null }

  const prefixed = LOCALES.find((l) => l !== 'en' && (a === `${l}/index` || a.startsWith(`${l}/`)))
  const locale: MdLocale = prefixed ?? 'en'
  let p = prefixed ? a.slice(prefixed.length + 1) : a
  if (p === 'index') p = ''
  else if (p === '' ) return null

  const page = (await inventory()).find((x) => x.locale === locale && x.path === p)
  if (!page) return null
  const canonical = htmlUrl(locale, p)
  const parts = p.split('/')

  let body: string | null = null
  if (p === '') body = await home(page)
  else if (p === 'about') body = await about(page)
  else if (p === 'contact') body = await contact(page)
  else if (p === 'brief') body = await brief(page)
  else if (p === 'internship') body = await internship(page)
  else if (p === 'services') body = await servicesIndex(page)
  else if (parts[0] === 'services' && isServiceSlug(parts[1])) body = await service(page, parts[1])
  else if (p === 'portfolio') body = await portfolio(page)
  else if (parts[1] === 'category') body = await category(page, parts[2])
  else if (parts[1] === 'tag') body = await listing(page, (await projectsOf()).filter((x) => (x.tags ?? []).some((tg) => slugify(tg) === parts[2])))
  else if (parts[1] === 'client') body = await listing(page, (await projectsOf()).filter((x) => slugify(x.client) === parts[2]))
  else if (parts[0] === 'portfolio') {
    const proj = (await projectsOf()).find((x) => x.slug === parts[1])
    body = proj ? await project(page, proj) : null
  } else if (p === 'insights') body = await articles(page)
  else if (parts[0] === 'insights') {
    const post = (await postsOf()).find((x) => x.slug === parts[1])
    body = post ? article(page, post) : null
  } else if (parts[0] === 'legal') body = await legal(page, parts[1])

  return body ? { body, canonical } : null
}
