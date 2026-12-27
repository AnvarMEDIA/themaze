import { test, expect } from '@playwright/test'
import en from '../../messages/en.json'
import ru from '../../messages/ru.json'
import uz from '../../messages/uz.json'

/**
 * The homepage answers "branding agency in Tashkent": the title, one <h1>
 * that says so above the slogan, the first paragraph, and the same in the
 * page's Markdown twin. Three languages.
 */

const PAGES = [
  { path: '/',   md: '/index.md',    m: en, title: 'Branding Agency in Tashkent | MAZE Studio' },
  { path: '/ru', md: '/ru/index.md', m: ru, title: 'Брендинговое агентство в Ташкенте | MAZE Studio' },
  { path: '/uz', md: '/uz/index.md', m: uz, title: 'Toshkentdagi brending agentligi | MAZE Studio' },
]

const text = (html: string) => html.replace(/<[^>]+>/g, '').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()

for (const { path, md, m, title } of PAGES) {
  test(`${path} says what the studio is`, async ({ baseURL }) => {
    // No cookies, so the address answers in its own language.
    const res = await fetch(`${baseURL}${path}`, { redirect: 'manual' })
    expect(res.status).toBe(200)
    const html = await res.text()

    expect(html.match(/<title>([^<]*)<\/title>/)?.[1]).toBe(title)
    expect(html).toContain(`<meta property="og:title" content="${title}"/>`)
    expect(html).toContain(`<meta name="description" content="${m.hero.metaDesc}"/>`)

    const h1s = html.match(/<h1[\s\S]*?<\/h1>/g) ?? []
    expect(h1s).toHaveLength(1)
    expect(text(h1s[0] ?? '')).toBe(`${m.hero.kicker} ${m.hero.line1} ${m.hero.line2} ${m.hero.words[0]}`)

    const after = html.slice(html.indexOf('</h1>'))
    expect(text(after.match(/<p[ >][\s\S]*?<\/p>/)?.[0] ?? '')).toBe(m.hero.subtitle)

    const twin = await (await fetch(`${baseURL}${md}`)).text()
    expect(twin.startsWith(`# ${title}`)).toBe(true)
    expect(twin).toContain(m.hero.subtitle)
  })
}
