import { test, expect, type Page } from '@playwright/test'
import sharp from 'sharp'

/** The public site is pure white with pure black text, and the other way round in the dark theme. */

const WHITE = 'rgb(255, 255, 255)', BLACK = 'rgb(0, 0, 0)'

const lightness = ([r, g, b]: number[]) => {
  const f = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
}
const contrast = (a: number[], b: number[]) => {
  const [hi, lo] = [lightness(a), lightness(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

const look = (page: Page) => page.evaluate(() => {
  const root = getComputedStyle(document.documentElement), body = getComputedStyle(document.body)
  const v = (name: string) => root.getPropertyValue(name).trim().split(/\s+/).map(Number)
  return {
    page: body.backgroundColor, text: body.color, heading: getComputedStyle(document.querySelector('h1')!).color,
    bar: document.querySelector('meta[name="theme-color"]')?.getAttribute('content')?.toUpperCase(),
    bg: v('--bg'), surface: v('--surface'), muted: v('--muted'), border: v('--border'), gray: v('--gray'),
  }
})

for (const [theme, page_, text_, bar] of [['light', WHITE, BLACK, '#FFFFFF'], ['dark', BLACK, WHITE, '#000000']] as const) {
  test(`the ${theme} theme is pure black and white, its greys have no tint`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem('theme', t), theme)
    await page.goto('/ru/services')
    await expect.poll(async () => (await look(page)).page).toBe(page_)
    const c = await look(page)
    expect(c.text).toBe(text_)
    expect(c.heading).toBe(text_)
    await expect.poll(async () => (await look(page)).bar).toBe(bar)
    for (const grey of [c.surface, c.muted, c.border, c.gray]) expect(new Set(grey).size, grey.join(' ')).toBe(1)
    expect(contrast(c.muted, c.bg)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(c.muted, c.surface)).toBeGreaterThanOrEqual(4.5)
  })
}

test('nothing lies over the page: its empty places are exactly #FFFFFF, or #000000', async ({ page }) => {
  for (const [theme, value] of [['light', 255], ['dark', 0]] as const) {
    await page.goto('/ru/legal/privacy')
    await page.evaluate((t) => { localStorage.setItem('theme', t); localStorage.setItem('maze_cookie_consent', 'rejected') }, theme)
    await page.reload()
    await expect.poll(async () => (await look(page)).page).toBe(theme === 'light' ? WHITE : BLACK)
    const pixels = await sharp(await page.screenshot()).removeAlpha().raw().toBuffer()
    let pure = 0
    for (let i = 0; i < pixels.length; i += 3) if (pixels[i] === value && pixels[i + 1] === value && pixels[i + 2] === value) pure++
    // The rest is letters, lines and the menu.
    expect(pure / (pixels.length / 3), theme).toBeGreaterThan(0.6)
  }
})

test('the browser’s own frame is white too', async ({ request }) => {
  const manifest = await (await request.get('/site.webmanifest')).json()
  expect([manifest.background_color, manifest.theme_color]).toEqual(['#FFFFFF', '#FFFFFF'])
})
