import { test, expect, type Page } from '@playwright/test'
import { answerAbout, writeBooks } from './financeAnswers'
import { SIGNED_IN, signIn } from './financeSession'
import { useFinanceSandbox } from './financeSandbox'
import { GLYPHS } from '../../components/admin/finance/mfc/glyphs'
import { ADMIN_SERIES, ADMIN_THEMES } from '../../lib/admin/theme'
import { DEFAULT_CATEGORIES } from '../../lib/mfc/defaults'
import { DEFAULT_ICON, ICON_CHOICES, distinctIcons, iconFor, iconsByText } from '../../lib/mfc/icons'
import { TILE_TINT, contrastOnSurface } from '../../lib/mfc/palette'
import { MfcCategorySchema } from '../../lib/mfc/validation'

/** The look of MFC: the icon set, the tokens, and the windows on a phone. Made-up data. */

test.describe('category icons', () => {
  test('every icon has a picture, can be saved, and is there once', () => {
    expect(new Set(ICON_CHOICES.map((c) => c.emoji)).size).toBe(ICON_CHOICES.length)
    expect(new Set(ICON_CHOICES.map((c) => c.glyph)).size).toBe(ICON_CHOICES.length)
    for (const c of ICON_CHOICES) {
      expect(GLYPHS[c.glyph], c.glyph).toBeTruthy()
      // The family is five code points in one picture, and was refused.
      expect(MfcCategorySchema.safeParse({ name: 'x', icon: c.emoji }).success, `${c.emoji} ${c.ru}`).toBe(true)
    }
    expect(iconFor(DEFAULT_ICON)).toBeTruthy()
    for (const bad of ['', '🛒🚕', 'ab', '🛒 ']) {
      expect(MfcCategorySchema.safeParse({ name: 'x', icon: bad }).success, bad).toBe(bad === '🛒 ') // trimmed
    }
  })

  test('what is saved already keeps its picture, with or without the invisible selector', () => {
    for (const c of DEFAULT_CATEGORIES) expect(iconFor(c.icon), `${c.icon} ${c.name}`).toBeTruthy()
    expect(iconFor('🛍')).toBe(iconFor('🛍️'))
    expect(iconFor('🦄')).toBeUndefined()
  })

  test('a name finds its icon, and not one that only begins the same', () => {
    const first = (name: string) => iconsByText(name)[0]?.ru
    expect(first('Обед в офисе')).toBe('Обед')
    expect(first('Доставка еды')).toBe('Доставка')
    expect(first('Зубной врач')).toBe('Стоматолог')
    expect(first('Барбер')).toBe('Барбер')
    expect(first('Игрушки')).toBe('Дети')
    expect(first('Card')).toBe('Карта и кредиты')
    expect(iconsByText('Taxi').map((c) => c.ru)).toEqual(['Такси'])
    expect(iconsByText('ab')).toEqual([])
  })

  test('categories with one icon are offered icons of their own; the rest are left alone', () => {
    const cat = (id: string, nameRu: string, icon: string) => ({ id, name: '', nameRu, icon })
    const offers = distinctIcons([
      cat('a', 'Рестораны', '🍽️'), cat('b', 'Обед', '🍽'), cat('c', 'Доставка', '🍽️'), cat('d', 'Всякое', '🍽️'), cat('e', 'Такси', '🚕'),
    ])
    expect(offers.map((o) => [o.category.id, o.icon])).toEqual([['b', '🍱'], ['c', '🛵']])
    expect(distinctIcons([cat('a', 'Такси', '🚕'), cat('b', 'Кофе', '☕')])).toEqual([])
  })
})

/** A colour laid thinly over what is under it. */
const laid = (over: string, under: string, share: number) => '#' + [1, 3, 5].map((i) => {
  const [a, b] = [over, under].map((h) => parseInt(h.slice(i, i + 2), 16))
  return Math.round(a * share + b * (1 - share)).toString(16).padStart(2, '0')
}).join('')

test('the icon of a category is seen on its tile, and words on a tinted row are read, in both themes', () => {
  for (const theme of ['light', 'dark'] as const) {
    const t = ADMIN_THEMES[theme]
    for (const color of [...ADMIN_SERIES[theme], '#101030', '#FFFFFF']) {
      for (const share of TILE_TINT) expect(contrastOnSurface(t.ink, laid(color, t.card, share)), `${color} in ${theme}`).toBeGreaterThanOrEqual(3)
    }
    // A row that is its own bar: about a fifth of the colour behind the words (fillOf).
    for (const color of [...ADMIN_SERIES[theme], t.red, t.green, t.blue, t.yellow, t.step4]) {
      const row = laid(color, laid(t.ink, t.card, 0.075), 0.21)
      for (const ink of [t.ink, t.soft]) expect(contrastOnSurface(ink, row), `${ink} on ${color} in ${theme}`).toBeGreaterThanOrEqual(4.5)
    }
  }
})

/** Opens a screen; a change is written down and answered as done. */
async function open(page: Page, path: string) {
  const changed: { what: string; body: Record<string, unknown> }[] = []
  await signIn(page)
  await page.route('**/api/finance/**', async (route) => {
    const url = new URL(route.request().url()), method = route.request().method()
    if (method === 'GET') return route.fulfill({ json: await answerAbout(url) })
    changed.push({ what: `${method} ${url.pathname.replace('/api/finance/mfc/', '')}`, body: route.request().postDataJSON() })
    return route.fulfill({ json: {} })
  })
  await page.goto(path)
  await expect(page.locator('main .animate-pulse')).toHaveCount(0)
  return changed
}

test.describe('screens', () => {
  test.skip(!SIGNED_IN, 'needs JWT_SECRET and a server on this machine')
  useFinanceSandbox()
  test.beforeEach(writeBooks)

  test('a category on the overview opens the expenses behind it', async ({ page }) => {
    await open(page, '/login/mfc')
    await page.locator('main a[href*="category="]', { hasText: 'Продукты' }).click()
    await expect(page).toHaveURL(/\/login\/mfc\/expenses\?category=/)
    const rows = page.locator('main ul button:visible, main tbody tr[tabindex]:visible')
    await expect(rows).toHaveCount(1)
    await expect(rows).toContainText('Продукты')
    await expect(page.getByLabel('Категория', { exact: true })).not.toHaveValue('')
    await page.getByRole('button', { name: 'Сбросить' }).click()
    await expect(page).toHaveURL(/\/login\/mfc\/expenses$/)
    await expect(rows).toHaveCount(10)
  })

  test('a new category takes the icon its name asks for, until one is picked', async ({ page }) => {
    const changed = await open(page, '/login/mfc/categories')
    await page.getByRole('button', { name: 'Новая категория' }).click()
    const form = page.getByRole('dialog')
    await form.getByLabel('Название', { exact: true }).fill('Стоматолог')
    await expect(form.getByRole('button', { name: 'Стоматолог' }).first()).toHaveAttribute('aria-pressed', 'true')
    await form.getByLabel('Лимит на месяц').pressSequentially('1500000')
    await expect(form.getByLabel('Лимит на месяц')).toHaveValue('1\u00A0500\u00A0000')
    await form.getByRole('button', { name: 'Сохранить' }).click()
    await expect.poll(() => changed.length).toBe(1)
    expect(changed[0]).toMatchObject({ what: 'POST categories', body: { name: 'Стоматолог', icon: '🦷', monthlyLimit: 1_500_000 } })

    await page.getByRole('button', { name: 'Новая категория' }).click()
    await form.getByLabel('Название', { exact: true }).fill('Такси')
    await form.getByPlaceholder('Найти: такси, спорт, подарок').fill('подар')
    await form.getByRole('button', { name: 'Подарки' }).click()
    await form.getByRole('button', { name: 'Сохранить' }).click()
    await expect.poll(() => changed.length).toBe(2)
    expect(changed[1].body).toMatchObject({ name: 'Такси', icon: '🎁' })
  })

  test('a limit is corrected in the middle without the caret running away', async ({ page }) => {
    await open(page, '/login/mfc/categories')
    await page.getByRole('button', { name: 'Новая категория' }).click()
    const limit = page.getByRole('dialog').getByLabel('Лимит на месяц')
    await limit.pressSequentially('1234567')
    for (let i = 0; i < 4; i++) await limit.press('ArrowLeft') // 1 234| 567
    await limit.press('Backspace')
    await limit.pressSequentially('99')
    await expect(limit).toHaveValue('12\u00A0399\u00A0567')
  })

  test('the + of the bottom bar adds from a screen that has no expenses on it', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'about the phone layout')
    await open(page, '/login/mfc/telegram')
    await page.getByRole('button', { name: 'Добавить расход' }).tap()
    await expect(page).toHaveURL(/\/login\/mfc$/)
    await expect(page.getByRole('dialog', { name: 'Добавить расход' })).toBeVisible()
  })

  for (const width of [390, 340]) {
    test(`the windows fit a phone ${width}px wide, with the button in sight`, async ({ page }, info) => {
      test.skip(info.project.name !== 'mobile', 'about the phone layout')
      await page.setViewportSize({ width, height: 700 })
      for (const [path, opener, done] of [
        ['/login/mfc', 'Добавить расход', /сумму/],
        ['/login/mfc/categories', 'Новая категория', /^Сохранить/],
      ] as const) {
        await page.unrouteAll({ behavior: 'ignoreErrors' })
        await open(page, path)
        await page.getByRole('button', { name: opener }).tap()
        const sheet = page.locator('.mfc-sheet')
        await expect(sheet.getByRole('button', { name: done })).toBeInViewport({ ratio: 1 })
        expect(await sheet.evaluate((e) => [e, ...e.querySelectorAll('.overflow-y-auto')].map((x) => x.scrollWidth - x.clientWidth)), path).toEqual([0, 0])
      }
    })
  }

  test('the handle pulls the window down; with something typed it asks first', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'about the phone layout')
    await open(page, '/login/mfc')
    const pull = async () => {
      const box = (await page.locator('.mfc-sheet').boundingBox())!
      await page.mouse.move(box.x + box.width / 2, box.y + 12)
      await page.mouse.down()
      await page.mouse.move(box.x + box.width / 2, box.y + 250, { steps: 6 })
      await page.mouse.up()
    }
    const sheet = page.getByRole('dialog')
    const settled = () => expect.poll(async () => { const b = (await page.locator('.mfc-sheet').boundingBox())!; return Math.round(b.y + b.height) }).toBe(page.viewportSize()!.height)

    await page.getByRole('button', { name: 'Добавить расход' }).tap()
    await settled()
    await sheet.getByRole('button', { name: '5', exact: true }).tap()
    await pull()
    await expect(page.getByRole('alertdialog')).toBeVisible()
    await page.getByRole('alertdialog').getByRole('button').last().tap() // stay
    await settled()
    await expect(sheet.getByText('5сум')).toBeVisible()

    await sheet.getByRole('button', { name: 'Стереть' }).tap()
    await pull()
    await expect(sheet).toHaveCount(0)
  })
})
