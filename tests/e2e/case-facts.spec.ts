import { test, expect } from '@playwright/test'
import captions from '../../content/image-alts.json'
import { imageAlt } from '../../lib/projectMeta'
import { caseFacts } from '../../lib/projectText'
import type { Project } from '../../lib/types'

/** What a case says beside its description: captions, and facts the client confirmed. */

test.skip(({ isMobile }) => isMobile, 'plain code: once is enough')

const project = (extra: Partial<Project> = {}): Project => ({
  id: 'x', slug: 'x', title: 'Name', client: 'Client', categories: ['branding'], year: 2026, description: '', shortDescription: '',
  coverImage: '', images: [], tags: [], services: [], featured: false, accentColor: '#000', createdAt: '', updatedAt: '', ...extra,
})

const all = Object.entries(captions as Record<string, Record<'en' | 'ru' | 'uz', string>>)

test('every caption is there in three languages, short, and said once', () => {
  expect(all.length).toBeGreaterThan(300)
  for (const l of ['en', 'ru', 'uz'] as const) {
    const texts = all.map(([, c]) => c[l])
    expect(texts.filter((x) => !x?.trim() || x.length > 125)).toEqual([])
    expect(texts.filter((x, i) => texts.indexOf(x) !== i)).toEqual([])
  }
  // The apostrophe of L'Éclair is the client's own, not a letter's.
  const uzbek = (s: string) => s.replaceAll("L'Éclair", '')
  expect(all.filter(([, c]) => /[а-яё]/i.test(c.uz) || /[‘’'`]/.test(uzbek(c.uz))).map(([k]) => k)).toEqual([])
  expect(all.filter(([, c]) => !/[а-яё]/i.test(c.ru)).map(([k]) => k)).toEqual([])
})

test('a caption typed in the admin wins, in its own language only', () => {
  const [file, caption] = all[0]
  const url = `https://store.example/portfolio/${file}`
  const plain = project()
  expect(imageAlt(plain, url, 'ru')).toBe(caption.ru)
  expect(imageAlt(plain, url, 'uz')).toBe(caption.uz)
  const edited = project({ imageAlts: { [url]: 'My words' } })
  expect(imageAlt(edited, url, 'en')).toBe('My words')
  expect(imageAlt(edited, url, 'ru')).toBe(caption.ru)
  expect(imageAlt(project({ imageAltsRu: { [url]: 'Мои слова' } }), url, 'ru')).toBe('Мои слова')
})

test('a picture nobody has described still names the case', () => {
  expect(imageAlt(project(), 'https://store.example/portfolio/new.jpg', 'ru')).toContain('Name')
})

test('a fact is shown only in the language it is written in', () => {
  const p = project({ taskRu: 'Задача', quoteRu: 'Спасибо', quoteAuthorRu: 'Имя', durationUz: '6 hafta' })
  expect(caseFacts(p, 'ru')).toMatchObject({ task: 'Задача', quote: 'Спасибо', author: 'Имя', duration: '' })
  expect(caseFacts(p, 'uz')).toMatchObject({ task: '', quote: '', duration: '6 hafta' })
  expect(caseFacts(p, 'en')).toMatchObject({ task: '', solution: '', duration: '', quote: '', role: '' })
})
