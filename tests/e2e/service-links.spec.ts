import { test, expect } from '@playwright/test'
import { casesByService, NAME_GENERATOR_URL, serviceOf } from '../../lib/serviceLinks'
import { SERVICE_SLUGS, type ServiceSlug } from '../../lib/services'
import type { Project } from '../../lib/types'

/** Links between the cases and the services, and from every page to every service. */

const LOCALES = ['', '/ru', '/uz'] as const
const hrefs = (html: string) => new Set([...html.matchAll(/<a[^>]*\shref="([^"]+)"/g)].map((m) => m[1]))

test('a service delivered on a case leads to its page, in any of the three languages', () => {
  // As the studio writes them in the admin.
  const names: Array<[ServiceSlug | null, string[]]> = [
    ['naming',     ['Naming', 'Brand Naming', 'Нейминг', 'Neyming']],
    ['logo',       ['Logo Design', 'Logo design', 'Разработка логотипа', 'Logotip dizayni']],
    ['identity',   ['Brand Identity', 'Corporate identity', 'Brand Identity System', 'Visual Identity', 'Фирменный стиль', 'Firma uslubi',
                    'Brand Guidelines', 'Brand book', 'Брендбук', 'Brendbuk']],
    ['strategy',   ['Brand Strategy', 'Brand strategy', 'Бренд-стратегия', 'Brend strategiyasi']],
    ['packaging',  ['Packaging design', 'Label design', 'Дизайн упаковки', 'Дизайн этикетки', 'Qadoq dizayni', 'Etiketka dizayni']],
    ['rebranding', ['Rebranding', 'Ребрендинг', 'Rebrending']],
    ['ui-ux',      ['UX design', 'Mobile app UI design', 'UX проектирование', 'Дизайн система и UI кит', 'UX loyihalash']],
    ['print',      ['Print preparation', 'Подготовка к печати', 'Bosmaga tayyorlash']],
    ['motion',     ['Logo animation', 'Анимация логотипа', 'Logotip animatsiyasi']],
    [null,         ['Sub-branding', 'Суббрендинг', 'Subbrending', 'Brand Color Palette', 'Фирменная палитра', 'Typography System',
                    'Типографическая система', 'Tagline', 'Слоган', 'Illustration', 'Дизайн носителей', 'Product Strategy', 'Presentation mockups']],
  ]
  for (const [slug, list] of names) for (const n of list) expect(serviceOf(n), n).toBe(slug)
})

test('the service pages show different cases, the fitting ones first', () => {
  const p = (id: string, categories: string[], services: string[] = []) => ({ id, slug: id, categories, services }) as unknown as Project
  // Filed the way the live ones are: the same cases under several categories.
  const all = ['a', 'b', 'c'].map((id) => p(id, ['branding', 'naming', 'identity'], ['Naming']))
    .concat(['d', 'e', 'f'].map((id) => p(id, ['branding', 'identity'], ['Brand Identity'])),
            ['g', 'h', 'i'].map((id) => p(id, ['branding'])), p('z', ['ui-ux'], ['UX design']))
  const chosen = casesByService(all)
  const ids = (s: ServiceSlug) => chosen[s].map((x) => x.id)
  expect(ids('naming')).toEqual(['a', 'b', 'c'])
  expect(ids('ui-ux')).toEqual(['z'])
  expect(ids('identity').slice(0, 3)).toEqual(['d', 'e', 'f'])
  expect(ids('branding')).toEqual(expect.arrayContaining(['g', 'h', 'i']))
  expect(ids('motion')).toEqual([])
  for (const s of SERVICE_SLUGS) expect(new Set(ids(s)).size).toBe(ids(s).length)
})

test('every service has at least five pages of its own language leading to it', async ({ request }) => {
  for (const l of LOCALES) {
    const linking = new Map<string, number>()
    const pages = ['/', '/about', '/contact', '/services', '/portfolio', '/legal/privacy', ...SERVICE_SLUGS.map((s) => `/services/${s}`)]
    const found = await Promise.all(pages.map(async (page) => {
      const url = page === '/' ? l || '/' : l + page
      const res = await request.get(url)
      expect(res.status(), url).toBe(200)
      return [url, hrefs(await res.text())] as const
    }))
    for (const [url, links] of found) for (const s of SERVICE_SLUGS) {
      const to = `${l}/services/${s}`
      if (url !== to && links.has(to)) linking.set(s, (linking.get(s) ?? 0) + 1)
    }
    for (const s of SERVICE_SLUGS) expect(linking.get(s) ?? 0, `${l}/services/${s}`).toBeGreaterThanOrEqual(5)
  }
})

test('a case leads to the services done in it, and a page of cases to nothing missing', async ({ request }) => {
  for (const l of LOCALES) {
    const list = await (await request.get(`${l}/portfolio`)).text()
    const cases = [...hrefs(list)].filter((h) => new RegExp(`^${l}/portfolio/(?!category|tag|client)[^/#?]+$`).test(h))
    expect(cases.length).toBeGreaterThan(0)
    let linked = 0
    for (const url of cases) {
      const html = await (await request.get(url)).text()
      const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'))
      for (const h of hrefs(main)) if (h.startsWith(`${l}/services/`)) {
        linked++
        expect(SERVICE_SLUGS as readonly string[], h).toContain(h.slice(`${l}/services/`.length))
      }
    }
    expect(linked, l || 'en').toBeGreaterThan(0)
  }
})

test('the naming page offers the free name generator', async ({ request }) => {
  for (const l of LOCALES) {
    expect(hrefs(await (await request.get(`${l}/services/naming`)).text()).has(NAME_GENERATOR_URL)).toBe(true)
    expect(hrefs(await (await request.get(`${l}/services/logo`)).text()).has(NAME_GENERATOR_URL)).toBe(false)
    expect(await (await request.get(`${l}/services/naming.md`)).text()).toContain(`](${NAME_GENERATOR_URL})`)
  }
})
