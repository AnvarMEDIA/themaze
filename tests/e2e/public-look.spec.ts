import { test, expect, type Page } from '@playwright/test'

/**
 * What a visitor needs of every public page, measured rather than looked at:
 * text that can be read, things to press that a finger hits, nothing wider
 * than the screen, forms that say what is wrong beside the field.
 */

const PAGES = ['/ru', '/uz/services', '/ru/services/logo', '/ru/portfolio', '/uz/about', '/ru/contact', '/uz/brief', '/ru/internship', '/ru/legal/privacy']

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('maze_cookie_consent', 'rejected'))
  // A visit of a test is not a visit.
  await page.route(/\/api\/(visit|analytics)/, (r) => r.fulfill({ json: {} }))
})

/** Scrolls through, so that what appears on the way has appeared. */
async function through(page: Page) {
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += 500) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)) }
    scrollTo(0, 0)
  })
  await page.waitForTimeout(700)
}

for (const theme of ['light', 'dark'] as const) {
  test(`every page in the ${theme} theme can be read and pressed`, async ({ page, isMobile }) => {
    test.setTimeout(90_000)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.addInitScript((t) => localStorage.setItem('theme', t), theme)
    for (const path of PAGES) {
      await page.goto(path)
      await through(page)
      const found = await page.evaluate((phone) => {
        type C = number[]
        const rgb = (s: string): C => { const n = (s.match(/[\d.]+/g) ?? []).map(Number); return n.length < 4 ? [...n.slice(0, 3), 1] : n }
        const over = (a: C, b: C): C => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3]))
        const light = (c: C) => { const f = c.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2] }
        const seen = (e: Element) => { const s = getComputedStyle(e), q = e.getBoundingClientRect(); return s.visibility !== 'hidden' && q.width > 1 && q.height > 1 }
        const out = { small: [] as string[], pale: [] as string[], tight: [] as string[], wide: document.documentElement.scrollWidth - innerWidth, h1: document.querySelectorAll('h1').length }
        const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
        for (let n = walk.nextNode(); n; n = walk.nextNode()) {
          const text = n.textContent!.trim(), e = n.parentElement!
          if (!/[\p{L}\p{N}]/u.test(text) || !seen(e) || e.closest('script,style,noscript,[aria-hidden="true"],.sr-only')) continue
          const s = getComputedStyle(e), px = parseFloat(s.fontSize)
          if (px < 12) out.small.push(`${px}px ${text.slice(0, 30)}`)
          // Over a picture there is no one colour to compare with.
          let bg: C = document.documentElement.classList.contains('dark') ? [0, 0, 0] : [255, 255, 255], shown = 1, picture = false
          const under: C[] = []
          // The chosen language stands on a pill of its own, laid under the word.
          const pill = e.querySelector(':scope > span:empty')
          if (pill && getComputedStyle(pill).position === 'absolute') under.push(rgb(getComputedStyle(pill).backgroundColor))
          for (let a: Element | null = e; a; a = a.parentElement) {
            const t = getComputedStyle(a)
            shown *= Number(t.opacity)
            if (t.backgroundImage !== 'none' || a.parentElement?.querySelector(':scope > img, :scope > picture')) picture = true
            const c = rgb(t.backgroundColor)
            if (c[3] > 0) under.push(c)
            if (c[3] === 1) break
          }
          if (picture || shown < 1) continue
          for (const c of under.reverse()) bg = over(c, bg)
          const [hi, lo] = [light(over(rgb(s.color), bg)), light(bg)].sort((a, b) => b - a)
          const ratio = (hi + 0.05) / (lo + 0.05), large = px >= 24 || (px >= 18.66 && Number(s.fontWeight) >= 700)
          if (ratio < (large ? 3 : 4.5)) out.pale.push(`${ratio.toFixed(2)} ${text.slice(0, 30)}`)
        }
        if (phone) for (const e of document.querySelectorAll<HTMLElement>('a, button, input:not([type=hidden]), select, textarea, summary')) {
          // A link inside a sentence is as high as its line.
          if (!seen(e) || e.closest('.sr-only, [aria-hidden="true"]') || getComputedStyle(e).display === 'inline') continue
          // What takes the finger may be larger than what is seen: an invisible edge around it.
          const edge = getComputedStyle(e, '::before')
          const height = Math.max(e.getBoundingClientRect().height, edge.content !== 'none' && edge.position === 'absolute' ? parseFloat(edge.height) || 0 : 0)
          if (height < 43.5) out.tight.push(`${Math.round(height)}px ${(e.getAttribute('aria-label') || e.innerText || e.tagName).trim().slice(0, 30)}`)
        }
        return out
      }, isMobile)
      expect(found, path).toEqual({ small: [], pale: [], tight: [], wide: 0, h1: 1 })
    }
  })
}

test('nothing is wider than the narrowest phone, a tablet or a laptop', async ({ page, isMobile }) => {
  test.skip(isMobile, 'sets its own widths')
  test.setTimeout(60_000)
  for (const width of [320, 768, 1024]) {
    await page.setViewportSize({ width, height: 800 })
    for (const path of ['/uz', '/uz/services', '/ru/services/logo', '/uz/portfolio', '/uz/contact', '/uz/brief']) {
      await page.goto(path)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${path} at ${width}`).toBe(0)
    }
  }
})

test('project cards are there however fast one scrolls', async ({ page }) => {
  await page.goto('/ru/portfolio')
  const cards = page.locator('main a[href*="/portfolio/"]:not([href*="/category/"]):not([href*="/tag/"])')
  expect(await cards.count()).toBeGreaterThan(3)
  // Jumped to, not scrolled: cards used to wait for a script and stood blank for seconds.
  await cards.last().evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior }))
  const shown = () => cards.last().evaluate((e) => { let o = 1; for (let a: Element | null = e; a; a = a.parentElement) o *= Number(getComputedStyle(a).opacity); return o })
  await expect.poll(shown, { timeout: 1_000 }).toBe(1)
})

test('the services page leads to each service from its top', async ({ page }) => {
  await page.goto('/ru/services')
  const links = page.locator('main a[href^="#"]')
  const anchors = await links.evaluateAll((all) => all.map((a) => a.getAttribute('href')!.slice(1)))
  expect(anchors.length).toBeGreaterThanOrEqual(8)
  for (const id of anchors) await expect(page.locator(`[id="${id}"]`), id).toHaveCount(1)
})

test('the menu holds everything on a short phone, and the page behind it is out of reach', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the menu of a phone')
  for (const size of [{ width: 390, height: 664 }, { width: 320, height: 568 }]) {
    await page.setViewportSize(size)
    await page.goto('/ru')
    await page.locator('header button[aria-expanded]').click()
    const menu = page.locator('#mobile-menu, [role="dialog"]').first()
    const start = menu.getByRole('link', { name: /Начать проект/ })
    await expect(start).toBeVisible()
    // The smallest phone there is may scroll the menu; any other shows all of it at once.
    if (size.width < 360) await start.scrollIntoViewIfNeeded()
    await expect.poll(async () => { const b = await start.boundingBox(); return !!b && b.y >= 0 && b.y + b.height <= size.height }, { message: `${size.width}×${size.height}` }).toBe(true)
    await expect(page.locator('main')).toHaveAttribute('inert', '')
    await page.keyboard.press('Escape')
    await expect(start).toBeHidden()
    await expect(page.locator('main')).not.toHaveAttribute('inert', '')
  }
})

test('a tap leaves no cursor on the screen of a phone', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'a mouse has one')
  await page.goto('/ru')
  await page.touchscreen.tap(180, 420)
  await page.waitForTimeout(400)
  const drawn = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('body *')].filter((e) => {
    const s = getComputedStyle(e)
    return s.position === 'fixed' && s.pointerEvents === 'none' && s.display !== 'none' && parseFloat(s.borderRadius) >= 50 && e.offsetWidth > 0 && e.offsetWidth < 100
  }).length)
  expect(drawn).toBe(0)
})

test('the disc waits outside the window, and follows a mouse plugged in later', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the disc is for a mouse')
  // A tablet that gets its mouse after the page has loaded.
  await page.addInitScript(() => {
    const real = window.matchMedia.bind(window)
    const late = Object.assign(new EventTarget(), { matches: false, media: '(hover: hover) and (pointer: fine)' })
    window.matchMedia = ((q: string) => (q === late.media ? late : real(q))) as typeof window.matchMedia
    Object.assign(window, { plugIn: () => { late.matches = true; late.dispatchEvent(new Event('change')) } })
  })
  await page.goto('/ru')
  await page.waitForLoadState('networkidle')
  const dot = () => page.evaluate(() => { const r = document.querySelector('[data-custom-cursor]')!.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2].map(Math.round) })
  await page.mouse.move(300, 300)
  await page.waitForTimeout(300)
  expect(Math.max(...(await dot()))).toBeLessThan(0)
  await page.evaluate(() => (window as unknown as { plugIn: () => void }).plugIn())
  await expect(async () => {
    await page.mouse.move(400, 320)
    await page.mouse.move(420, 340)
    expect(await dot()).toEqual([420, 340])
  }).toPass({ timeout: 5000 })
})

test('a form says what is missing beside the field, and takes one there', async ({ page }) => {
  let sent = 0
  await page.route(/\/api\/(inquiries|brief|internship)/, (r) => { sent++; return r.fulfill({ json: { ok: true } }) })
  await page.goto('/ru/contact')
  const form = page.locator('main form')
  await form.locator('button[type=submit]').click()
  const name = form.locator('[aria-invalid="true"]').first()
  await expect(name).toBeFocused()
  const note = await name.getAttribute('aria-describedby')
  await expect(page.locator(`[id="${note!.split(' ').pop()}"]`)).toBeVisible()
  await name.fill('Имя')
  await expect(form.locator('.field-error').filter({ hasText: /имя/i })).toHaveCount(0)
  expect(sent).toBe(0)
})

test('the cookie banner lets refuse as easily as accept', async ({ page }) => {
  await page.addInitScript(() => localStorage.removeItem('maze_cookie_consent'))
  await page.goto('/ru')
  const banner = page.getByRole('dialog').or(page.getByRole('region')).filter({ has: page.getByRole('button', { name: /Принять/ }) }).last()
  const buttons = banner.getByRole('button')
  await expect(buttons).toHaveCount(2)
  // It slides in: measured once it stands still.
  await expect.poll(async () => { const y = (await buttons.nth(0).boundingBox())!.y; await page.waitForTimeout(80); return (await buttons.nth(0).boundingBox())!.y - y }).toBe(0)
  const [a, b] = [(await buttons.nth(0).boundingBox())!, (await buttons.nth(1).boundingBox())!]
  expect(Math.abs(a.width - b.width)).toBeLessThanOrEqual(1)
  expect(a.height).toBe(b.height)
  expect(a.y).toBe(b.y)
})
