import { test, expect } from '@playwright/test'

test('unknown path renders styled 404', async ({ page }) => {
  const res = await page.goto('/en/this-route-does-not-exist')
  expect(res?.status()).toBe(404)
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/Lost in the maze/i)
})

// It used to carry the English homepage's title in every language.
for (const [path, title, skip] of [
  ['/no-such-page', 'Page Not Found', 'Skip to main content'],
  ['/ru/no-such-page', 'Страница не найдена', 'Перейти к содержанию'],
  ['/uz/no-such-page', 'Sahifa topilmadi', null],
  ['/ru/portfolio/no-such-case', 'Страница не найдена', null],
] as const) {
  test(`${path} says so in its own language`, async ({ page, request }) => {
    const res = await request.get(path)
    expect(res.status()).toBe(404)
    expect(await res.text()).toContain(`<title>${title} | MAZE Studio</title>`)
    await page.goto(path)
    await expect(page).toHaveTitle(`${title} | MAZE Studio`)
    if (skip) await expect(page.locator('a[href="#main"], a[href="#main-content"]').first()).toHaveText(skip)
  })
}

test('the mobile menu asks to get in touch in the page’s language', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the menu of a phone')
  await page.goto('/ru')
  expect(await page.content()).not.toContain('Skip to main content')
  await page.getByRole('button', { name: /меню|menu/i }).first().click()
  await expect(page.getByText('Get in touch')).toHaveCount(0)
})
