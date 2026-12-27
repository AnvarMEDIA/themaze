import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import en from '../../messages/en.json'
import uz from '../../messages/uz.json'
import uzCases from '../../content/portfolio-uz.json'
import { projectText } from '../../lib/projectText'
import { pick, localized, formatBrowserDate } from '../../lib/locale'
import type { Project } from '../../lib/types'
import { getAllProjects, updateProject } from '../../lib/portfolio'
import { mkdtempSync, mkdirSync } from 'node:fs'
import { writeStore } from '../../lib/store'
import { tmpdir } from 'node:os'

/**
 * The Uzbek version: /uz pages in Uzbek (Latin script), every language
 * alternate naming it, the switcher offering it, and its words written
 * with the letters Uzbek uses (oʻ, gʻ, tutuq belgisi), not apostrophes.
 */
test.skip(({ isMobile }) => isMobile, 'markup and text: once is enough')

const CYRILLIC = /[А-Яа-яЁё]/
// An ASCII or curly apostrophe between two letters: "O'zbekiston" instead of "Oʻzbekiston".
const APOSTROPHE_IN_WORD = /\p{L}['’‘`]\p{L}/u

function strings(o: unknown, at = ''): Array<[string, string]> {
  if (typeof o === 'string') return [[at, o]]
  if (Array.isArray(o)) return o.flatMap((v, i) => strings(v, `${at}[${i}]`))
  if (o && typeof o === 'object') return Object.entries(o).flatMap(([k, v]) => strings(v, `${at}.${k}`))
  return []
}

test('the Uzbek messages have every key the English ones have, in Latin script, with Uzbek letters', () => {
  const keys = (o: unknown) => strings(o).map(([k]) => k).sort()
  expect(keys(uz)).toEqual(keys(en))
  const cyr = strings(uz).filter(([, v]) => CYRILLIC.test(v))
  expect(cyr, 'Cyrillic left in messages/uz.json').toEqual([])
  const apos = strings(uz).filter(([, v]) => APOSTROPHE_IN_WORD.test(v))
  expect(apos, 'apostrophes instead of ʻ/ʼ').toEqual([])
  // Every {placeholder} the English string has, the Uzbek one has.
  const ph = (s: string) => (s.match(/\{\w+/g) ?? []).sort().join()
  const enMap = new Map(strings(en))
  const lost = strings(uz).filter(([k, v]) => ph(v) !== ph(enMap.get(k) ?? ''))
  expect(lost).toEqual([])
})

test('the Uzbek case studies and legal documents are complete and in Latin script', () => {
  const cases = uzCases as Record<string, { title: string; shortDescription: string; description: string; services: string[]; results?: string }>
  expect(Object.keys(cases).length).toBeGreaterThanOrEqual(37)
  for (const [slug, c] of Object.entries(cases)) {
    expect(c.title && c.shortDescription && c.description && c.services.length, slug).toBeTruthy()
    for (const [k, v] of strings(c)) {
      expect(CYRILLIC.test(v), `${slug}${k}`).toBe(false)
    }
  }
  for (const doc of ['privacy', 'terms', 'cookies']) {
    const text = fs.readFileSync(path.join(process.cwd(), 'content', 'legal', `${doc}.uz.md`), 'utf-8')
    expect(text.startsWith('# '), doc).toBe(true)
    expect(CYRILLIC.test(text), doc).toBe(false)
  }
})

test('a project reads in Uzbek, falling back to Russian, then English, field by field', () => {
  const p = {
    title: 'Axelus', titleRu: 'Акселус', titleUz: '',
    shortDescription: 'EN short', shortDescriptionRu: 'RU short', shortDescriptionUz: 'UZ short',
    description: 'EN long', descriptionRu: '', descriptionUz: '',
    services: ['Logo'], servicesRu: ['Логотип'], servicesUz: [],
  } as unknown as Project
  expect(projectText(p, 'uz')).toMatchObject({ title: 'Акселус', shortDescription: 'UZ short', description: 'EN long', services: ['Логотип'] })
  expect(projectText(p, 'ru')).toMatchObject({ title: 'Акселус', shortDescription: 'RU short' })
  expect(projectText(p, 'en')).toMatchObject({ title: 'Axelus', shortDescription: 'EN short' })
  expect(localized('uz', 'en', 'ru', '  ')).toBe('ru')
  expect(pick('uz', { en: 1, ru: 2, uz: 3 })).toBe(3)
  expect(pick('xx', { en: 1, ru: 2, uz: 3 })).toBe(1)
})

test('the reviewed Uzbek of a case wins over the old stored one until the admin saves its own', async () => {
  // May left machine Uzbek in the store ("uy товarlari"); it must not show.
  const home = process.cwd()
  const dir = mkdtempSync(path.join(tmpdir(), 'maze-uz-'))
  mkdirSync(path.join(dir, 'data'))
  const seed = (uzCases as Record<string, { shortDescription: string }>)['aaa-ice-cream']
  process.chdir(dir)
  // Through the store, not only the file: the store serves what this worker
  // last wrote for a few seconds, and another file may just have written.
  await writeStore('portfolio', { projects: [{
    id: 'p1', slug: 'aaa-ice-cream', title: 'AAA Ice Cream', client: 'AAA', categories: ['branding'], year: 2024,
    description: '', shortDescription: '', coverImage: '', images: [], tags: [], services: [], featured: false,
    accentColor: '#000000', createdAt: '2026-05-01T00:00:00.000Z', updatedAt: '2026-05-01T00:00:00.000Z',
    shortDescriptionUz: 'muzqaymoq товarlari', metaTitleUz: 'eski',
  }] })
  try {
    const [before] = await getAllProjects()
    expect(before.shortDescriptionUz).toBe(seed.shortDescription)
    expect(before.metaTitleUz).toBe('')
    await updateProject('p1', { shortDescriptionUz: 'Admin yozgan matn' } as never)
    const [after] = await getAllProjects()
    expect(after.uzEditedAt).toBeTruthy()
    expect(after.shortDescriptionUz).toBe('Admin yozgan matn')
  } finally {
    process.chdir(home)
  }
})

test('/uz pages are Uzbek: lang, title, headings, and no Russian or English left in the page text', async ({ page }) => {
  for (const p of ['/uz', '/uz/services', '/uz/services/print', '/uz/portfolio', '/uz/contact', '/uz/brief', '/uz/about', '/uz/legal/privacy']) {
    const res = await page.goto(p)
    expect(res?.status(), p).toBe(200)
    expect(await page.locator('html').getAttribute('lang'), p).toBe('uz')
    const main = (await page.locator('main').innerText()).replace(/\s+/g, ' ')
    // Cyrillic would be a Russian fallback showing through.
    const cyr = main.match(/[^.!?]*[А-Яа-яЁё][^.!?]*/)
    expect(cyr?.[0] ?? '', p).toBe('')
  }
  await page.goto('/uz/services')
  expect(await page.locator('h1').innerText()).toContain(uz.servicesPage.heroHeading.replace(/\.$/, ''))
  expect(await page.title()).toContain(uz.servicesPage.metaTitle)
})

test('the language switcher offers EN, RU and UZ and keeps the page', async ({ page }) => {
  await page.goto('/services')
  const group = page.getByRole('group', { name: 'Language switcher' }).first()
  await expect(group.getByRole('button')).toHaveText(['EN', 'RU', 'UZ'])
  await group.getByRole('button', { name: 'Oʻzbekcha' }).click()
  await page.waitForURL('**/uz/services')
  await expect(page.locator('h1')).toContainText(uz.servicesPage.heroHeading.replace(/\.$/, ''))
  await expect(page.locator('html')).toHaveAttribute('lang', 'uz')
})

test('every page names its Uzbek alternate, and the Uzbek page is its own canonical', async ({ request }) => {
  const html = await (await request.get('/uz/services/print')).text()
  const alternates = Object.fromEntries([...html.matchAll(/<link rel="alternate" hrefLang="([^"]+)" href="([^"]+)"/g)].map((m) => [m[1], m[2]]))
  expect(Object.keys(alternates).sort()).toEqual(['en', 'ru', 'uz', 'x-default'])
  expect(alternates.uz).toBe('https://www.maze.uz/uz/services/print')
  expect(html).toContain('<link rel="canonical" href="https://www.maze.uz/uz/services/print"/>')
  expect(html).toMatch(/<meta property="og:locale" content="uz_UZ"\/>/)

  const xml = await (await request.get('/sitemap.xml')).text()
  expect(xml).toContain('<loc>https://www.maze.uz/uz/services/print</loc>')
  expect(xml).toContain('hreflang="uz" href="https://www.maze.uz/services/print"'.replace('/services', '/uz/services'))
  const en = (xml.match(/<loc>https:\/\/www\.maze\.uz(?!\/(ru|uz)(\/|<))[^<]*<\/loc>/g) ?? []).length
  const uzCount = (xml.match(/<loc>https:\/\/www\.maze\.uz\/uz(\/[^<]*)?<\/loc>/g) ?? []).length
  expect(uzCount).toBe(en)
})

test('the Uzbek Markdown pages answer and link to the other languages', async ({ request }) => {
  const res = await request.get('/uz/index.md')
  expect(res.status()).toBe(200)
  expect(res.headers()['link']).toBe('<https://www.maze.uz/uz>; rel="canonical"')
  const body = await res.text()
  expect(body).toContain('Til: Oʻzbekcha')
  expect(body).toContain('[English](https://www.maze.uz/index.md)')
  expect(body).toContain('[Русский](https://www.maze.uz/ru/index.md)')

  const llms = await (await request.get('/llms.txt')).text()
  expect(llms).toContain('## Xizmatlar')
  expect(llms).toContain('https://www.maze.uz/uz/services/print.md')
  const uzbekPart = llms.slice(llms.indexOf('> MAZE Studio — Toshkent'), llms.indexOf('## Facts')) + llms.slice(llms.indexOf('## Xizmatlar'), llms.indexOf('## Portfolio'))
  expect(uzbekPart.length).toBeGreaterThan(500)
  expect(APOSTROPHE_IN_WORD.test(uzbekPart)).toBe(false)
})

test('Uzbek dates are Uzbek, on the server and in the browser', async ({ page }) => {
  // The server's full ICU knows the Uzbek months …
  expect(new Intl.DateTimeFormat('uz-Latn-UZ', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(2026, 11, 19))).toBe('19-dekabr, 2026')
  // … and the browser gets the same words from lib/locale, whatever its ICU.
  expect(formatBrowserDate(new Date(2026, 11, 19), 'uz', 'long')).toBe('19-dekabr, 2026')
  expect(formatBrowserDate(new Date(2026, 0, 5), 'uz', 'short')).toBe('05.01.26')
  await page.goto('/uz/brief')
  await expect(page.locator('.brief-sheet')).not.toContainText(/M\d{1,2}\b/)
})
