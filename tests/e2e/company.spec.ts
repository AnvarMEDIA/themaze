import { test, expect } from '@playwright/test'
import { COMPANY, companyOf, OFFICE, withoutStudioName, type Office } from '../../lib/company'
import { internshipJsonLd, localBusinessJsonLd, organizationJsonLd } from '../../lib/jsonLd'
import { projectMetaTitle } from '../../lib/projectMeta'
import { resolveTitle } from '../../lib/seo'
import type { SiteSettings } from '../../lib/settings'
import type { Project } from '../../lib/types'
import seed from '../../data/settings.json'

/**
 * The studio's details come from one file (lib/company.ts) with the admin's
 * values over it: the structured data, the contact page, the footer, the
 * Markdown pages and llms.txt say the same thing, and nothing unconfirmed.
 */

test.skip(({ isMobile }) => isMobile, 'markup and text: once is enough')

const ADMIN = {
  email: 'go@themaze.uz', phone: '+998 99 722 70 70', telegram: 't.me/mazeuz', whatsapp: '',
  address: 'Tashkent, Uzbekistan', addressDetail: 'Unconfirmed street, 1',
  instagram: 'https://instagram.com/maze.creative', behance: '', linkedin: '', twitter: '', favicon: '',
} as SiteSettings

const OPEN: Office = {
  street: { en: 'Test street, 1', ru: 'Тестовая улица, 1', uz: 'Sinov koʻchasi, 1' },
  geo:    { latitude: 1.5, longitude: 2.5 },
  mapUrl: 'https://maps.example/office',
  hours:  { text: { en: 'Mon–Fri', ru: 'Пн–Пт', uz: 'Du–Ju' }, days: ['Monday', 'Friday'], opens: '10:00', closes: '19:00' },
}

type Ld = Record<string, unknown>
const ldOf = (html: string): Ld[] =>
  [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].flatMap((m): Ld[] => { const v = JSON.parse(m[1]) as Ld | Ld[]; return Array.isArray(v) ? v : [v] })

test('while the office is not confirmed, no street, pin or hours are published', () => {
  test.skip(OFFICE !== null, 'the office is confirmed')
  const ld = localBusinessJsonLd(ADMIN) as Ld
  expect(ld.geo).toBeUndefined()
  expect(ld.openingHoursSpecification).toBeUndefined()
  expect(ld.hasMap).toBeUndefined()
  expect(JSON.stringify([ld, organizationJsonLd(ADMIN)])).not.toContain('Unconfirmed')
  expect((ld.address as Ld).addressLocality).toBe('Tashkent')
})

test('once it is, all of them appear together', () => {
  const ld = localBusinessJsonLd(ADMIN, OPEN) as Ld
  expect((ld.address as Ld).streetAddress).toBe('Test street, 1')
  expect(ld.geo).toEqual({ '@type': 'GeoCoordinates', latitude: 1.5, longitude: 2.5 })
  expect(ld.hasMap).toBe('https://maps.example/office')
  expect((ld.openingHoursSpecification as Ld).opens).toBe('10:00')
  // A pin nobody has checked stays out even then.
  expect((localBusinessJsonLd(ADMIN, { ...OPEN, geo: undefined }) as Ld).geo).toBeUndefined()
})

test('the internship posting has the same address as every other page', () => {
  const posting = (office?: Office) =>
    internshipJsonLd({ locale: 'ru', title: 't', intro: 'i', sections: [], datePosted: '2026-12-28' }, office).jobLocation.address
  expect(posting()).toEqual((organizationJsonLd(ADMIN) as Ld).address)
  expect(posting(OPEN)).toEqual((localBusinessJsonLd(ADMIN, OPEN) as Ld).address)
})

test('the admin wins over the file; a profile cleared there leaves the site', () => {
  const c = companyOf({ ...ADMIN, phone: '+998 00 000 00 00' })
  expect(c.phone).toEqual({ text: '+998 00 000 00 00', href: 'tel:+998000000000' })
  expect(c.socials.map((s) => s.label)).toEqual(['Instagram', 'Telegram'])
  expect(c.whatsapp).toBeNull()
  for (const typed of ['t.me/mazeuz', 'https://t.me/mazeuz', '@mazeuz', 'mazeuz', 'https://t.me/mazeuz/'])
    expect(companyOf({ ...ADMIN, telegram: typed }).telegram, typed).toEqual({ text: '@mazeuz', href: 'https://t.me/mazeuz' })
  expect(companyOf(null).phone.text).toBe(COMPANY.phone)
})

test('the bundled settings, shown when the store does not answer, are the real ones', () => {
  const c = companyOf(seed as unknown as SiteSettings)
  expect([c.email, c.phone.text, c.telegram.href]).toEqual([COMPANY.email, COMPANY.phone, COMPANY.telegram])
  expect(c.sameAs).toEqual(companyOf(null).sameAs)
})

test('one spelling of the name at the end of a case title', () => {
  for (const [typed, clean] of [
    ['Centromed — брендинг и фирменный стиль | MAZE Creative', 'Centromed — брендинг и фирменный стиль'],
    ['Chocoluxe — Branding & Logo Design | Maze Creative', 'Chocoluxe — Branding & Logo Design'],
    ['Axelus — Naming & Branding | MAZE Studio', 'Axelus — Naming & Branding'],
    ['Maze Runner — Branding', 'Maze Runner — Branding'],
    ['MAZE Studio', 'MAZE Studio'],
  ]) expect(withoutStudioName(typed)).toBe(clean)

  const project = { title: 'Centromed', client: 'Centromed', categories: ['branding'], metaTitle: 'Centromed — Branding | MAZE Creative' } as unknown as Project
  expect(resolveTitle(projectMetaTitle(project, 'en')).full).toBe('Centromed — Branding | MAZE Studio')
})

test('every page: the name, its other names, both profiles, a real picture', async ({ baseURL }) => {
  for (const path of ['/', '/ru', '/uz']) {
    const html = await (await fetch(`${baseURL}${path}`, { redirect: 'manual' })).text()
    const nodes = ldOf(html)
    const org = nodes.find((n) => n['@id'] === `${String(n.url).replace(/\/$/, '')}/#organization`) ?? nodes.find((n) => String(n['@id']).endsWith('#organization'))
    const biz = nodes.find((n) => String(n['@id']).endsWith('#localbusiness'))
    for (const node of [org, biz]) {
      expect(node?.name, path).toBe('MAZE Studio')
      expect(node?.alternateName).toEqual(expect.arrayContaining(['Maze Agency', 'Maze Creative']))
      expect(node?.sameAs).toEqual(expect.arrayContaining(['https://t.me/mazeuz', 'https://yandex.uz/maps/org/maze_agency/194139053519/']))
    }
    expect(String(biz?.image)).toMatch(/\.(jpe?g|png|webp)$/)
  }
  const picture = await fetch(`${baseURL}${COMPANY.image}`)
  expect(picture.status).toBe(200)
  expect(picture.headers.get('content-type')).toBe('image/jpeg')
})

test('the contact page, its Markdown twin and llms.txt agree, in the page\'s language', async ({ baseURL }) => {
  const CITY = { '': 'Tashkent, Uzbekistan', '/ru': 'Ташкент, Узбекистан', '/uz': 'Toshkent, Oʻzbekiston' }
  const llms = await (await fetch(`${baseURL}/llms.txt`)).text()
  for (const [prefix, city] of Object.entries(CITY)) {
    const html = await (await fetch(`${baseURL}${prefix}/contact`, { redirect: 'manual' })).text()
    const md   = await (await fetch(`${baseURL}${prefix}/contact.md`)).text()
    const phone = html.match(/href="(tel:[^"]+)"/)?.[1].replace('tel:', '')
    expect(phone, prefix).toBeTruthy()
    for (const text of [html, md]) expect(text, prefix).toContain(city)
    for (const text of [md, llms]) expect(text.replace(/[ ()-]/g, ''), prefix).toContain(phone)
    // Handles that were made up as placeholders once.
    for (const text of [html, md, llms]) expect(text).not.toMatch(/instagram\.com\/mazestudio|behance\.net\/mazestudio|t\.me\/mazestudio|99 999 99 99/)
  }
})
