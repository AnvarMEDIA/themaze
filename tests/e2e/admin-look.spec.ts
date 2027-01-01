import { test, expect, type Page } from '@playwright/test'
import { answerAbout, writeBooks } from './financeAnswers'
import { SIGNED_IN, signIn } from './financeSession'
import { useFinanceSandbox } from './financeSandbox'
import { ADMIN_LANG_COOKIE, pickLang, word } from '../../lib/admin/lang'
import { ADMIN_THEMES } from '../../lib/admin/theme'
import { translate } from '../../lib/finance/i18n'
import { contrastOnSurface } from '../../lib/mfc/palette'

/** The look of the panel, Finance and MFC: two themes, and every screen in two languages. */

const BASE = process.env.PLAYWRIGHT_BASE_URL ?? `http://localhost:${process.env.PLAYWRIGHT_PORT ?? 3100}`
const speak = (page: Page, lang: 'en' | 'ru') => page.context().addCookies([{ name: ADMIN_LANG_COOKIE, value: lang, url: BASE }])

test.describe('the rules', () => {
  test.skip(({ isMobile }) => isMobile, 'pure functions: once is enough')

  test('every ink can be read on every surface, in both themes', () => {
    for (const theme of ['light', 'dark'] as const) {
      const t = ADMIN_THEMES[theme]
      for (const surface of ['page', 'panel', 'card', 'pill', 'inset'] as const) {
        for (const ink of ['ink', 'soft', 'dim', 'red-ink', 'green-ink', 'blue-ink', 'yellow-ink'] as const) {
          expect(contrastOnSurface(t[ink], t[surface]), `${theme}: ${ink} on ${surface}`).toBeGreaterThanOrEqual(4.5)
        }
      }
      for (const red of ['red', 'red-hi'] as const) expect(contrastOnSurface(t['on-red'], t[red]), `${theme}: a button`).toBeGreaterThanOrEqual(4.5)
    }
  })

  test('the language is the one chosen; before that, the browser’s', () => {
    expect(pickLang('en', 'ru-RU')).toBe('en')
    expect(pickLang(undefined, 'ru-RU,ru;q=0.9,en;q=0.8')).toBe('ru')
    expect(pickLang(undefined, 'uz')).toBe('ru')
    expect(pickLang('xx', 'en-US,ru;q=0.5')).toBe('en')
    expect(pickLang(null, null)).toBe('en')
  })

  test('a number and its word agree', () => {
    const ru = (n: number) => word('ru', n, ['day', 'days'], ['день', 'дня', 'дней'])
    expect([1, 2, 5, 11, 12, 21, 22, 25, 111, 0].map(ru)).toEqual(['день', 'дня', 'дней', 'дней', 'дней', 'день', 'дня', 'дней', 'дней', 'дней'])
    expect(translate('ru', 'rec.dueBanner', { n: 3 })).toBe('Наступил срок: 3 платежа')
    expect(translate('en', 'rec.dueBanner', { n: 1 })).toBe('1 scheduled payment due')
    expect(translate('en', 'rec.dueBanner', { n: 3 })).toBe('3 scheduled payments due')
  })
})

test.describe('the screens', () => {
  test.skip(!SIGNED_IN, 'needs JWT_SECRET and a server on this machine')
  useFinanceSandbox()
  test.beforeEach(writeBooks)

  const answered = async (page: Page) => {
    await signIn(page)
    await page.route('**/api/finance/**', async (r) => (r.request().method() === 'GET' ? r.fulfill({ json: await answerAbout(new URL(r.request().url())) }) : r.abort()))
  }

  test('the theme is switched in one place for every section, and is there before the page is drawn', async ({ page }) => {
    await answered(page)
    await page.goto('/login')
    const html = page.locator('html')
    await expect(html).toHaveAttribute('data-admin', 'light')
    await page.getByRole('button', { name: 'Тёмная тема' }).click()
    await expect(html).toHaveAttribute('data-admin', 'dark')
    await expect(page.getByRole('button', { name: 'Тёмная тема' })).toHaveAttribute('aria-pressed', 'true')

    // What the page has at its first line, before any of its scripts.
    await page.addInitScript(() => {
      const seen: (string | undefined)[] = ((window as unknown as { seen: unknown }).seen = [])
      new MutationObserver(() => { if (document.querySelector('.adm header')) seen.push(document.documentElement.dataset.admin) }).observe(document, { childList: true, subtree: true })
    })
    for (const path of ['/login/finance', '/login/mfc', '/login/settings']) {
      await page.goto(path)
      await expect(html).toHaveAttribute('data-admin', 'dark')
      expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), path).toBe('rgb(20, 20, 18)')
      expect(new Set(await page.evaluate(() => (window as unknown as { seen: string[] }).seen)), path).toEqual(new Set(['dark']))
    }
    await page.getByRole('button', { name: 'Светлая тема' }).click()
    await expect(html).toHaveAttribute('data-admin', 'light')
  })

  test('the language is switched in one place for every section, and the server writes in it', async ({ page }) => {
    await answered(page)
    await page.goto('/login/finance/transactions')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Операции')
    await page.getByRole('button', { name: 'EN', exact: true }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Transactions')
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    for (const [path, title] of [['/login', 'Dashboard'], ['/login/projects', 'Projects'], ['/login/mfc/categories', 'Categories']] as const) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(title)
    }
    expect(await (await page.request.get('/login/settings')).text()).toContain('Site settings')
    // The endpoints too.
    const refused = (await page.request.patch('/api/partners/reorder', { data: {} }).then((r) => r.json())) as { error: string }
    expect(refused.error).toBe('Some fields are filled in wrong')
  })

  test('what Finance had chosen on its own before is kept', async ({ page }) => {
    await answered(page)
    await page.context().clearCookies({ name: ADMIN_LANG_COOKIE })
    await page.addInitScript(() => localStorage.setItem('maze_finance_lang', 'ru'))
    await page.goto('/login/finance')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Финансовый обзор')
    expect((await page.context().cookies()).find((c) => c.name === ADMIN_LANG_COOKIE)?.value).toBe('ru')
  })

  test('changing the language loses nothing that is typed', async ({ page }) => {
    await answered(page)
    await page.goto('/login/projects/new')
    const client = page.getByPlaceholder('Имя клиента')
    await client.fill('Проверка')
    await page.getByRole('button', { name: 'EN', exact: true }).click()
    await expect(page.getByPlaceholder('Client name')).toHaveValue('Проверка')
  })

  test('a screen that breaks says so in the panel, in its language, and can be opened again', async ({ page }) => {
    await answered(page)
    let whole = false
    await page.route('**/api/internship', (r) => r.fulfill({ json: whole ? { settings: { open: true, openedAt: '2026-11-09' }, applications: [] } : { settings: { open: true }, applications: [] } }))
    for (const [lang, broke, again, title] of [['ru', 'Экран не открылся', 'Повторить', 'Стажировка'], ['en', 'This screen did not open', 'Try again', 'Internship']] as const) {
      await speak(page, lang)
      whole = false
      await page.goto('/login/internship')
      await expect(page.getByText(broke)).toBeVisible()
      await expect(page.getByRole('button', { name: again })).toBeVisible()
      await expect(page.getByRole('group', { name: lang === 'ru' ? 'Язык' : 'Language' })).toBeVisible()
      whole = true
      await page.getByRole('button', { name: again }).click()
      await expect(page.getByRole('heading', { name: title, level: 1 })).toBeVisible()
    }
  })

  // Names, notes and examples are people's own words; the rest of a screen is the panel's.
  const own = 'h1, nav, th, main > div > div:first-child button'
  for (const [name, paths] of [
    ['site', ['/login', '/login/projects', '/login/services', '/login/partners', '/login/map', '/login/numbers', '/login/team', '/login/testimonials', '/login/insights', '/login/inquiries', '/login/briefs', '/login/internship', '/login/seo', '/login/seo/pages', '/login/seo/answers', '/login/seo/ai', '/login/seo/code', '/login/settings']],
    ['money', ['/login/finance', '/login/finance/calendar', '/login/finance/transactions', '/login/finance/projects', '/login/finance/clients', '/login/finance/recurring', '/login/finance/reports', '/login/finance/settings', '/login/mfc', '/login/mfc/expenses', '/login/mfc/categories', '/login/mfc/telegram']],
  ] as const) {
    for (const lang of ['en', 'ru'] as const) {
      test(`${name} in ${lang}: each screen is in the language chosen and fits the window`, async ({ page }) => {
        await answered(page)
        await speak(page, lang)
        for (const path of paths) {
          await page.goto(path, { waitUntil: 'domcontentloaded' })
          await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
          const words = (await page.locator(own).allInnerTexts()).join(' ').replace(/\b(EN|RU|UZ|MFC|MAZE|CSV|My Finance Control|USD|EUR|RUB|Head|Body|Motion|cookie)\b/g, '')
          if (lang === 'en') expect(words, path).not.toMatch(/[А-Яа-яЁё]/)
          else expect(words, path).not.toMatch(/[A-Za-z]{4,}/)
          expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${path} in ${lang}`).toBeLessThanOrEqual(0)
        }
      })
    }
  }
})
