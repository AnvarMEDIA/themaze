import { test, expect, type Page } from '@playwright/test'
import { answerAbout, writeBooks } from './financeAnswers'
import { SIGNED_IN, signIn } from './financeSession'
import { useFinanceSandbox } from './financeSandbox'

/**
 * Finance and MFC on a phone and from a keyboard. The books are made up, with
 * sums and names as long as they get; the real code turns them into answers.
 *
 * The screens need a session, signed with JWT_SECRET, so they run only
 * against a server on this machine.
 */

useFinanceSandbox()
test.beforeEach(writeBooks)

const SCREENS = [
  '/login/finance', '/login/finance/calendar', '/login/finance/transactions', '/login/finance/projects', '/login/finance/clients',
  '/login/finance/clients/c1', '/login/finance/recurring', '/login/finance/reports', '/login/finance/settings',
  '/login/finance/archive/2026', '/login/finance/archive/2026/calendar', '/login/finance/archive/2026/transactions',
  '/login/finance/archive/2026/projects', '/login/finance/archive/2026/clients/c1', '/login/finance/archive/2026/reports',
  '/login/mfc', '/login/mfc/expenses', '/login/mfc/categories', '/login/mfc/telegram',
]

/** Opens the screen; what it changes on the server is only written down. */
async function open(page: Page, path: string) {
  const changed: string[] = []
  await signIn(page)
  await page.route('**/api/finance/**', async (route) => {
    const url = new URL(route.request().url())
    if (route.request().method() !== 'GET') { changed.push(`${route.request().method()} ${url.pathname}`); return route.fulfill({ status: 500, json: {} }) }
    return route.fulfill({ json: await answerAbout(url) })
  })
  await page.goto(path)
  await page.waitForLoadState('networkidle')
  return changed
}

/** Text that is out of its card or the page, or too pale to read (under 4.5:1). */
const troubles = (page: Page) => page.evaluate(() => {
  const parts = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number)
  const light = (c: string) => {
    const f = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)
    const [r, g, b] = parts(c)
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
  }
  const behind = (e: Element | null): string => {
    for (; e; e = e.parentElement) {
      const c = getComputedStyle(e).backgroundColor, a = parts(c)
      if (a.length < 4 || a[3] > 0.9) return c
    }
    return 'rgb(8, 8, 8)'
  }
  const found: string[] = []
  const wider = document.documentElement.scrollWidth - innerWidth
  if (wider > 0) found.push(`the page is ${wider}px wider than the screen`)
  for (const e of document.querySelectorAll('main *')) {
    const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())
    if (!own || !e.getClientRects().length || e.closest(':disabled')) continue
    const style = getComputedStyle(e), says = `«${e.textContent!.trim().slice(0, 40)}»`
    const a = light(style.color), b = light(behind(e)), ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
    if (ratio < 4.5) found.push(`${says} is pale: ${ratio.toFixed(1)}`)
    if (parseFloat(style.fontSize) < 11) found.push(`${says} is small: ${style.fontSize}`)
    // A wide table scrolls inside its card; everything else has to fit.
    if (e.closest('.overflow-x-auto')) continue
    if (e.closest('.truncate')) continue // cut on purpose, with an ellipsis
    const text = document.createRange()
    text.selectNodeContents(e)
    const card = e.closest('.rounded-xl, .rounded-lg, .rounded-mfc-card')?.getBoundingClientRect()
    const over = Math.round(text.getBoundingClientRect().right - (card?.right ?? innerWidth))
    if (over > 1) found.push(`${says} is ${over}px out`)
  }
  return found
})

test.describe('on a phone', () => {
  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== 'mobile', 'about the phone layout')
    test.skip(!SIGNED_IN, 'needs JWT_SECRET and a server on this machine')
  })

  for (const width of [390, 340]) {
    test(`everything fits and can be read at ${width}px`, async ({ page }) => {
      test.slow()
      await page.setViewportSize({ width, height: 780 })
      for (const path of SCREENS) {
        await page.unrouteAll({ behavior: 'ignoreErrors' })
        await open(page, path)
        await expect(page.locator('main .animate-pulse'), path).toHaveCount(0)
        expect(await troubles(page), path).toEqual([])
      }
    })
  }

  test('names of projects, payments and kinds of spending are not cut', async ({ page }) => {
    for (const [path, names] of [
      ['/login/finance/projects', ['Фирменный стиль, упаковка и', 'Логотип']],
      ['/login/finance/recurring', ['Аренда мастерской', 'Обслуживание сайта']],
      ['/login/finance/reports', ['Подрядчики', 'Подписки', 'Без категории']],
    ] as const) {
      await page.unrouteAll({ behavior: 'ignoreErrors' })
      await open(page, path)
      for (const name of names) {
        const box = path.endsWith('reports') ? page.locator('main button', { hasText: name }).getByText(name) : page.locator('main').getByText(name).first()
        await expect(box).toBeVisible()
        expect(await box.evaluate((e) => e.scrollWidth - e.clientWidth), name).toBeLessThanOrEqual(1)
      }
    }
  })

  test('the open tab is always in sight', async ({ page }) => {
    for (const path of ['/login/finance', '/login/finance/recurring', '/login/finance/settings', '/login/mfc/telegram']) {
      await page.unrouteAll({ behavior: 'ignoreErrors' })
      await open(page, path)
      // Finance scrolls its tabs at the top; MFC has them all at the bottom.
      const tab = page.locator('nav:visible [aria-current=page]').filter({ visible: true }).last()
      const [strip, box] = [await tab.locator('xpath=..').boundingBox(), await tab.boundingBox()]
      expect(box!.x, path).toBeGreaterThanOrEqual(strip!.x)
      expect(box!.x + box!.width, path).toBeLessThanOrEqual(strip!.x + strip!.width + 1)
    }
  })

  test('the add button and the messages above it never cover the last amount', async ({ page }) => {
    await open(page, '/login/mfc/expenses')
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    const add = (await page.getByRole('button', { name: 'Добавить расход' }).boundingBox())!
    const last = (await page.locator('main :text-matches("сум$"):visible').last().boundingBox())!
    expect(last.y + last.height).toBeLessThan(add.y)

    // Failing to lock the section says so: the message stands above the bar.
    await page.getByRole('button', { name: 'Заблокировать' }).click()
    const said = page.getByRole('status').first()
    await expect(said).toBeVisible()
    await expect.poll(async () => { const b = (await said.boundingBox())!; return b.y + b.height }).toBeLessThanOrEqual(add.y)

    // Over the entry sheet it is at the top: the bottom is where Save is.
    await page.getByRole('button', { name: 'Добавить расход' }).tap()
    const sum = page.getByRole('dialog').getByText('Сумма')
    await expect.poll(async () => { const b = (await said.boundingBox())!; return b.y + b.height - (await sum.boundingBox())!.y }).toBeLessThanOrEqual(0)
  })

  test('the order of categories is changed with arrows a finger can hit', async ({ page }) => {
    const changed = await open(page, '/login/mfc/categories')
    await page.getByRole('button', { name: 'Порядок' }).tap()
    const down = page.getByRole('button', { name: 'Ниже' }).first()
    const box = (await down.boundingBox())!
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(32)
    await down.tap()
    await expect.poll(() => changed.length).toBe(1)
  })

  for (const path of ['/login/finance/archive/2026', '/login/finance/archive/2026/clients/c1']) {
    test(`a tap on a month shows its exact amounts: ${path}`, async ({ page }) => {
      await open(page, path)
      const months = page.locator('main button[aria-label*="Приход:"]')
      const figures = page.locator('main dl')
      // The last month is open before any tap; the one before it has its own sum.
      await expect(figures).toContainText(/Приход\s*234\s567\s890\sсум/)
      await months.nth(-2).tap()
      await expect(months.nth(-2)).toHaveAttribute('aria-pressed', 'true')
      await expect(figures).toContainText(/Приход\s*235\s567\s890\sсум/)
      expect(new URL(page.url()).pathname).toBe(path)
      if (path === '/login/finance/archive/2026') {
        await page.getByRole('link', { name: 'Открыть в календаре' }).tap()
        await expect(page).toHaveURL(/archive\/2026\/calendar\?month=2026-11$/)
      }
    })
  }
})

test.describe('from a keyboard', () => {
  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== 'chromium', 'about the keyboard')
    test.skip(!SIGNED_IN, 'needs JWT_SECRET and a server on this machine')
  })

  const focusIn = (page: Page, selector: string) => page.evaluate((s) => !!document.activeElement?.closest(s), selector)

  test('quick add takes the focus, keeps it and gives it back', async ({ page }) => {
    const changed = await open(page, '/login/mfc')
    const add = page.getByRole('button', { name: 'Добавить', exact: true })
    await add.focus()
    await page.keyboard.press('Enter')
    const sheet = page.getByRole('dialog')
    await expect(sheet).toBeFocused()

    // Round the whole window and never out of it.
    const stops = await sheet.locator('button:enabled, input, select').count()
    for (let i = 0; i <= stops; i++) {
      await page.keyboard.press('Tab')
      expect(await focusIn(page, '[role=dialog]')).toBe(true)
    }

    // Enter presses the button Tab came to; it does not save.
    await page.keyboard.type('45000')
    await sheet.getByRole('button', { name: 'Продукты' }).focus()
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    await expect(sheet.getByRole('button', { name: 'Продукты' })).toHaveAttribute('aria-pressed', 'true')
    expect(changed).toEqual([])

    // The question about unsaved input is answered first; "stay" goes back.
    await page.keyboard.press('Escape')
    await expect(sheet.getByRole('alertdialog')).toBeVisible()
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press('Tab')
      expect(await focusIn(page, '[role=alertdialog]')).toBe(true)
    }
    await page.keyboard.press('Escape')
    await expect(sheet.getByRole('button', { name: 'Продукты' })).toBeFocused()

    // After a click Enter saves, wherever the focus stayed.
    await sheet.getByRole('button', { name: 'Транспорт' }).click()
    await page.keyboard.press('Enter')
    await expect.poll(() => changed.length).toBe(1)

    await sheet.getByRole('button', { name: 'Закрыть' }).click()
    await expect(sheet).toHaveCount(0)
    await expect(add).toBeFocused()
  })

  test('a form does the same', async ({ page }) => {
    await open(page, '/login/finance/clients')
    const add = page.getByRole('button', { name: 'Добавить клиента' })
    await add.focus()
    await page.keyboard.press('Enter')
    const form = page.getByRole('dialog')
    await expect(form).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    expect(await focusIn(page, '[role=dialog]')).toBe(true)
    await page.keyboard.press('Tab')
    expect(await focusIn(page, '[role=dialog]')).toBe(true)
    await page.keyboard.press('Escape')
    await expect(form).toHaveCount(0)
    await expect(add).toBeFocused()
  })

  test('buttons that show up under the mouse show up for Tab too', async ({ page }) => {
    await open(page, '/login/finance/projects')
    const edit = page.locator('main').getByRole('button', { name: 'Изменить' }).first()
    await edit.focus()
    await expect.poll(() => edit.evaluate((e) => getComputedStyle(e.parentElement!).opacity)).toBe('1')
  })
})
