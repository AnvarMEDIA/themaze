import { test, expect } from '@playwright/test'
import { createTranslator } from 'next-intl'
import en from '../../messages/en.json'
import ru from '../../messages/ru.json'
import uz from '../../messages/uz.json'
import type { Project } from '../../lib/types'

/**
 * "4 проекта", not "4 проектов": Russian has three forms, and the counter
 * on the portfolio pages chose between two.
 */
test.skip(({ isMobile }) => isMobile, 'words: once is enough')

const count = (locale: string, messages: typeof en, n: number) =>
  createTranslator({ locale, messages, namespace: 'portfolio' })('projectCount', { count: n })

test('the number of projects reads correctly in every language', () => {
  const forms: Array<[number, string]> = [
    [1, '1 проект'], [2, '2 проекта'], [4, '4 проекта'], [5, '5 проектов'], [11, '11 проектов'], [12, '12 проектов'],
    [21, '21 проект'], [22, '22 проекта'], [25, '25 проектов'], [37, '37 проектов'], [111, '111 проектов'],
  ]
  for (const [n, text] of forms) expect(count('ru', ru, n)).toBe(text)
  expect([1, 2, 21].map((n) => count('en', en, n))).toEqual(['1 project', '2 projects', '21 projects'])
  expect([1, 2, 37].map((n) => count('uz', uz, n))).toEqual(['1 loyiha', '2 loyiha', '37 loyiha'])
})

test('the portfolio and its categories show the count in that form', async ({ request }) => {
  const projects = (await (await request.get('/api/portfolio')).json()) as Project[]
  for (const c of [...new Set(projects.flatMap((p) => p.categories))]) {
    const n = projects.filter((p) => p.categories.includes(c)).length
    const res = await request.get(`/ru/portfolio/category/${c}`)
    // Another file may be adding or deleting a project of its own.
    const now = ((await (await request.get('/api/portfolio')).json()) as Project[]).filter((p) => p.categories.includes(c)).length
    if (now !== n) continue
    expect(await res.text(), c).toContain(`>${count('ru', ru, n)}</p>`)
  }
})
