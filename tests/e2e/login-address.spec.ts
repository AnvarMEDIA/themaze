import { test, expect, type Page } from '@playwright/test'
import { SIGNED_IN, signIn } from './financeSession'

/** The panel lives at /login, and nothing is left at /admin: not even a redirect that would tell where it went. */

test.describe('the address of the panel', () => {
  test.skip(({ isMobile }) => isMobile, 'the same answers on a phone')

  test('/admin and everything under it is an ordinary missing page', async ({ request }) => {
    for (const path of ['/admin', '/admin/login', '/admin/finance', '/admin/finance/mfc/expenses', '/admin/briefs/some-id/print', '/ru/admin', '/uz/admin/mfc']) {
      const res = await request.get(path, { maxRedirects: 0 })
      expect(res.status(), path).toBe(404)
      expect(await res.text(), path).not.toMatch(/href="[^"]*\/login/)
    }
    expect((await request.post('/api/admin/notify-indexing', { maxRedirects: 0 })).status()).toBe(404)
  })

  test('without a password there is the form, and nothing else', async ({ request }) => {
    const res = await request.get('/login')
    expect(res.status()).toBe(200)
    expect(res.headers()['x-robots-tag']).toBe('noindex, nofollow')
    const html = await res.text()
    expect(html).toContain('type="password"')
    expect(html).toMatch(/<meta name="robots" content="noindex/)
    for (const path of ['/login/projects', '/login/finance', '/login/mfc', '/login/seo', '/login/no-such-screen']) {
      const inside = await request.get(path, { maxRedirects: 0 })
      expect(inside.status(), path).toBe(307)
      expect(new URL(inside.headers().location!, 'http://x').pathname, path).toBe('/login')
    }
  })

  test('only /login itself: an address that begins like it is a missing page', async ({ request }) => {
    for (const path of ['/login-page', '/loginx', '/ru/login']) expect((await request.get(path, { maxRedirects: 0 })).status(), path).toBe(404)
  })

  test('the public files do not give the address away', async ({ request }) => {
    for (const path of ['/robots.txt', '/sitemap.xml', '/sitemap.md', '/llms.txt', '/']) {
      expect(await (await request.get(path)).text(), path).not.toMatch(/\/(admin|login)\b/)
    }
  })

  test('the panel carries none of the site’s tags, the site carries its own', async ({ request }) => {
    expect(await (await request.get('/login')).text()).not.toContain('googletagmanager')
    const site = await (await request.get('/ru')).text()
    expect(site).toContain('googletagmanager.com/ns.html')
    expect(site).toMatch(/<html lang="ru"/)
    expect(site.match(/<html/g)).toHaveLength(1)
  })
})

test.describe('with a session', () => {
  test.skip(!SIGNED_IN, 'needs JWT_SECRET and a server on this machine')

  const title = (page: Page) => page.getByRole('heading', { level: 1 })

  test('/login is the front page of the panel; leaving shows the form at the same address', async ({ page }) => {
    await signIn(page)
    await page.goto('/login')
    await expect(title(page)).toHaveText('Главная')
    await page.getByRole('button', { name: 'Все разделы' }).click()
    await page.getByRole('button', { name: 'Выйти' }).click()
    await expect(title(page)).toHaveText('Админ-панель')
    await expect(page).toHaveURL(/\/login$/)
    await expect(page.locator('header')).toHaveCount(0)
    await page.goto('/login/projects')
    await expect(page).toHaveURL(/\/login$/)
  })

  test('the right password opens it, a wrong one says so', async ({ page }) => {
    await signIn(page)
    const cookies = await page.context().cookies()
    await page.context().clearCookies({ name: 'maze_admin_token' })
    let ok = false
    await page.route('**/api/auth/login', async (r) => {
      if (!ok) return r.fulfill({ status: 401, json: { error: 'Incorrect password' } })
      await page.context().addCookies(cookies.filter((c) => c.name === 'maze_admin_token'))
      return r.fulfill({ json: { ok: true } })
    })
    await page.goto('/login')
    await page.getByLabel('Пароль').fill('nope')
    await page.getByRole('button', { name: 'Войти' }).click()
    await expect(page.getByText('Неверный пароль')).toBeVisible()
    ok = true
    await page.getByLabel('Пароль').fill('yes')
    await page.getByRole('button', { name: 'Войти' }).click()
    await expect(title(page)).toHaveText('Главная')
  })

  test('a screen that is not there says so inside the panel', async ({ page }) => {
    await signIn(page)
    await page.goto('/login/edit/no-such-project')
    await expect(page.getByText('Здесь ничего нет')).toBeVisible()
    await expect(page.getByRole('link', { name: 'На главную' })).toHaveAttribute('href', '/login')
  })
})
