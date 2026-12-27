import { test, expect } from '@playwright/test'

/**
 * What a visitor comes for is on the screen before any script has run: the
 * heading and the first paragraph arrive in the HTML at full opacity, in
 * nobody's mask, and only settle the last few pixels (.rise-in, .page-in).
 *
 * no-script.spec.ts is about browsers without scripts, and there a <noscript>
 * stylesheet helps. Here that stylesheet is taken out, which leaves exactly
 * what a browser with scripts shows while it is still fetching them.
 */

const PAGES = [
  '/', '/ru', '/uz', '/ru/about', '/ru/services', '/ru/services/branding',
  '/ru/portfolio', '/ru/contact', '/ru/internship', '/ru/brief', '/ru/legal/privacy',
]

test.describe('before any script', () => {
  test.use({ javaScriptEnabled: false })

  for (const path of PAGES) {
    test(`${path} shows its heading and first paragraph`, async ({ page }) => {
      await page.route((url) => url.pathname === path, async (route) => {
        const res = await route.fetch()
        const html = await res.text()
        await route.fulfill({ response: res, body: html.replace(/<noscript>[\s\S]*?<\/noscript>/g, '') })
      })
      await page.goto(path)
      const seen = await page.evaluate(() => {
        const h1 = document.querySelector('main h1')!
        const p  = Array.from(document.querySelectorAll('main p'))
          .find((el) => h1.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)!
        const parts = [h1, ...Array.from(h1.querySelectorAll('span:not([aria-hidden])')), p]
        return parts.map((el) => {
          let opacity = 1
          for (let e: Element | null = el; e; e = e.parentElement) opacity *= parseFloat(getComputedStyle(e).opacity)
          const box = el.getBoundingClientRect()
          return { text: (el.textContent ?? '').slice(0, 30), opacity, drawn: box.width > 0 && box.height > 0, inline: el.getAttribute('style') ?? '' }
        })
      })
      for (const part of seen) {
        expect(part.opacity, part.text).toBe(1)
        expect(part.drawn, part.text).toBe(true)
        // Framer Motion's "before" state, which only a script can end.
        expect(part.inline, part.text).not.toMatch(/opacity:0|transform:(?!none)/)
      }
    })
  }
})

test('the rotating word never moves the page', async ({ page }) => {
  // The widths where the longest word used to take a line of its own and
  // the shorter ones did not.
  for (const width of [375, 412, 430]) {
    await page.setViewportSize({ width, height: 823 })
    await page.goto('/')
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(1000)
    const tops = await page.evaluate(async () => {
      const words = document.querySelectorAll('.word-slot > [data-word]')
      const slot  = document.querySelector('.word-slot > :not([data-word])')!
      const p     = document.querySelector('h1 ~ div p')!
      const seen  = new Set<number>()
      // Every word in the slot in turn, rather than waiting for the timer.
      for (const word of Array.from(words)) {
        slot.textContent = word.getAttribute('data-word')
        seen.add(Math.round(p.getBoundingClientRect().top))
      }
      return { words: words.length, tops: Array.from(seen) }
    })
    expect(tops.words).toBeGreaterThan(1)
    expect(tops.tops, `${width}px`).toHaveLength(1)
  }
})

test('with reduced motion nothing on the first screen moves', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const moving = await page.evaluate(() =>
    Array.from(document.querySelectorAll('.page-in, .rise-in, .nudge-x')).filter((el) => getComputedStyle(el).animationName !== 'none').length)
  expect(moving).toBe(0)
})

test('the page a visitor lands on does not fade in, the next one does', async ({ page }) => {
  await page.goto('/services')
  await expect(page.locator('.page-in')).not.toHaveAttribute('data-navigated')
  await page.locator('footer a[href="/about"], header a[href="/about"]').first().evaluate((a: HTMLElement) => a.click())
  await expect(page).toHaveURL(/\/about$/)
  await expect(page.locator('.page-in')).toHaveAttribute('data-navigated')
  await expect(page.locator('.page-in')).toHaveCSS('opacity', '1')
})
