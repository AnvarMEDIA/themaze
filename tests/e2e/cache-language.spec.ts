import { test, expect } from '@playwright/test'
import http from 'http'
import path from 'path'
import { execFile } from 'child_process'
import en from '../../messages/en.json'
import ru from '../../messages/ru.json'

/**
 * Pages are built once and kept (lib/published), and the language of a page
 * is the one in its address; only the bare `/` looks at the visitor.
 */

const BASE  = process.env.PLAYWRIGHT_BASE_URL ?? `http://localhost:${process.env.PLAYWRIGHT_PORT ?? 3100}`
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(BASE)

/** One answer, redirects not followed. Not `fetch`, which writes Sec-Fetch headers of its own. */
function ask(path: string, headers: Record<string, string> = {}): Promise<{ code: number; headers: http.IncomingHttpHeaders; html: string }> {
  return new Promise((done, fail) => {
    http.get(new URL(path, BASE), { headers }, (res) => {
      let html = ''
      res.on('data', (d) => { html += d }).on('end', () => done({ code: res.statusCode ?? 0, headers: res.headers, html }))
    }).on('error', fail)
  })
}
const langOf = (html: string) => /<html[^>]*\blang="(\w+)"/.exec(html)?.[1]
const place  = (to: string | undefined) => to && new URL(to, BASE).pathname

const PAGES = ['', '/about', '/services', '/services/logo', '/portfolio', '/portfolio/category/branding', '/contact', '/brief', '/internship', '/legal/privacy']

test.describe('answers', () => {
  test.skip(!LOCAL, 'asks the local server')
  test.skip(({ isMobile }) => isMobile, 'no browser involved: once is enough')

  test('every kind of page is built ahead and kept, in the language of its address', async () => {
    for (const locale of ['en', 'ru', 'uz']) {
      for (const page of PAGES) {
        const path = `${locale === 'en' ? '' : `/${locale}`}${page}` || '/'
        // Another test may just have saved something: the page is then made
        // anew for the first who asks.
        let res = await ask(path)
        for (let i = 0; i < 5 && res.headers['x-nextjs-cache'] === 'MISS'; i++) {
          await new Promise((r) => setTimeout(r, 500))
          res = await ask(path)
        }
        expect(res.code, path).toBe(200)
        expect(res.headers['cache-control'], path).toContain('s-maxage')
        expect(['HIT', 'STALE'], path).toContain(res.headers['x-nextjs-cache'])
        expect(langOf(res.html), path).toBe(locale)
      }
    }
  })

  test('a page inside the site never sends the visitor to another language', async () => {
    for (const page of PAGES.filter(Boolean)) {
      for (const headers of [{ 'accept-language': 'ru-RU,ru;q=0.9' }, { 'accept-language': 'uz', cookie: 'NEXT_LOCALE=ru' }] as Record<string, string>[]) {
        const res = await ask(page, headers)
        expect(res.code, page).toBe(200)
        expect(langOf(res.html), page).toBe('en')
        expect(res.headers['set-cookie'], page).toBeUndefined()
      }
    }
    // The same for a Russian page and an English visitor.
    const res = await ask('/ru/services', { 'accept-language': 'en', cookie: 'NEXT_LOCALE=en' })
    expect([res.code, langOf(res.html)]).toEqual([200, 'ru'])
  })

  test('the root picks: the language chosen before, else the browser\u2019s, and writes nothing down', async () => {
    for (const [headers, to] of [
      [{}, null],
      [{ 'accept-language': 'en-GB' }, null],
      [{ 'accept-language': 'de-DE' }, null],
      [{ 'accept-language': 'ru-RU,ru;q=0.9,en;q=0.8' }, '/ru'],
      [{ 'accept-language': 'uz' }, '/uz'],
      [{ 'accept-language': 'ru', cookie: 'NEXT_LOCALE=en' }, null],
      [{ 'accept-language': 'en', cookie: 'NEXT_LOCALE=uz' }, '/uz'],
      // Going home from another page of the site: the English homepage was asked for.
      [{ 'accept-language': 'ru', 'sec-fetch-site': 'same-origin' }, null],
      [{ 'accept-language': 'ru', 'sec-fetch-site': 'cross-site' }, '/ru'],
    ] as [Record<string, string>, string | null][]) {
      const res = await ask('/', headers)
      const said = JSON.stringify(headers)
      expect(res.headers['set-cookie'], said).toBeUndefined()
      if (to) {
        expect(res.code, said).toBe(307)
        expect(place(res.headers.location), said).toBe(to)
        expect(res.headers.vary, said).toContain('Accept-Language')
      } else {
        expect(res.code, said).toBe(200)
        expect(langOf(res.html), said).toBe('en')
      }
    }
  })

  test('a redirect still says where to when it is asked for again', async () => {
    const projects = JSON.parse((await ask('/api/portfolio')).html) as { slug: string; client: string }[]
    const only = projects.find((p) => /^[\w ]+$/.test(p.client) && projects.filter((x) => x.client === p.client).length === 1)!
    const client = only.client.toLowerCase().replace(/ /g, '-')
    for (const [from, to] of [
      [`/ru/portfolio/client/${client}`, `/ru/portfolio/${only.slug}`],
      ['/uz/portfolio/tag/rebranding', '/uz/portfolio/category/rebranding'],
    ] as const) {
      for (const time of ['first', 'second', 'third']) {
        const res = await ask(from)
        expect(res.code, `${from}, ${time}`).toBe(308)
        expect(place(res.headers.location), `${from}, ${time}`).toBe(to)
      }
    }
  })

  test('a missing case is a 404, and so is a draft\u2019s preview for anyone but the admin', async () => {
    expect((await ask('/ru/portfolio/no-such-case')).code).toBe(404)
    expect((await ask('/portfolio/samarkand-heritage-hotel')).code).toBe(200)
    expect((await ask('/portfolio/samarkand-heritage-hotel/preview')).code).toBe(404)
  })
})

test.describe('a visitor with a Russian browser', () => {
  test.use({ locale: 'ru-RU' })

  test('chooses English, and it is remembered for a year', async ({ page, context, isMobile }) => {
    test.skip(isMobile, 'the switcher is in the menu there')
    await page.goto('/')
    await expect(page).toHaveURL(/\/ru$/)
    await page.getByRole('button', { name: 'English' }).first().click()
    await expect(page).toHaveURL(/:\d+\/$/)
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')

    const cookie = (await context.cookies()).find((c) => c.name === 'NEXT_LOCALE')
    expect(cookie?.value).toBe('en')
    expect(cookie!.expires).toBeGreaterThan(Date.now() / 1000 + 300 * 86_400)

    // A new visit: the choice wins over the browser.
    await page.goto('about:blank')
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(page).toHaveURL(/:\d+\/$/)
  })

  test('reads an English page sent by a link, and the logo keeps to English', async ({ page }) => {
    await page.goto('/services/naming')
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await page.locator('header a[href="/"], nav a[href="/"]').first().click()
    await expect(page).toHaveURL(/:\d+\/$/)
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  })
})

test('the contact form arrives with the service named in the address', async ({ page }) => {
  await page.goto('/ru/contact?service=packaging')
  await expect(page.locator('#cf-service')).toHaveValue(ru.servicesPage.cluster.packaging.title)
  // What the visitor picks instead stays.
  await page.locator('#cf-service').selectOption(ru.servicesPage.cluster.logo.title)
  await page.locator('#cf-name').fill('Тест')
  await expect(page.locator('#cf-service')).toHaveValue(ru.servicesPage.cluster.logo.title)

  await page.goto('/contact?service=nonsense')
  await expect(page.locator('#cf-name')).toBeVisible()
  await expect(page.locator('#cf-service')).toHaveValue('')

  // From a service page, without a reload.
  await page.goto('/services/print')
  await page.locator('a[href="/contact?service=print"]').first().click()
  await expect(page.locator('#cf-service')).toHaveValue(en.servicesPage.cluster.print.title)
})

test('a page loads only itself: the pages it links to wait for the pointer', async ({ page, isMobile }) => {
  test.skip(isMobile, 'has no pointer')
  const fetched: string[] = []
  page.on('request', (r) => { if (r.url().includes('_rsc=')) fetched.push(new URL(r.url()).pathname) })
  await page.goto('/ru')
  await page.locator('footer').scrollIntoViewIfNeeded()
  await page.waitForTimeout(800)
  expect(fetched).toEqual([])

  const link = page.locator('footer a[href="/ru/services/naming"]').first()
  await link.hover()
  await expect.poll(() => fetched).toEqual(['/ru/services/naming'])
  await link.click()
  await expect(page).toHaveURL(/\/ru\/services\/naming$/)
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru')
})

test('a kept page can be built from Blob, and does not wait for one that is silent', async ({ isMobile }) => {
  test.skip(isMobile, 'no browser involved: once is enough')
  // Next refuses to build a page with a `no-store` fetch in it, and only on
  // Vercel is the content fetched. In a process of its own, because the store
  // picks its backend as it loads.
  const file = `maze-data/team-abc.json`
  const blob = http.createServer((req, res) => {
    if (req.url?.includes('settings')) return // never answers
    const here = `http://${req.headers.host}/f/${file}`
    res.setHeader('content-type', 'application/json')
    res.end(JSON.stringify(req.url?.startsWith('/f/') ? ['read'] : {
      blobs: [{ url: here, downloadUrl: here, pathname: file, size: 8, uploadedAt: new Date().toISOString() }], hasMore: false,
    }))
  })
  await new Promise<void>((up) => { blob.listen(0, '127.0.0.1', up) })
  const { port } = blob.address() as { port: number }
  const script = `
    const seen = [], real = globalThis.fetch
    globalThis.fetch = (url, init) => { if (String(url).includes('/f/')) seen.push(init?.cache ?? 'unset'); return real(url, init) }
    const { readForKeeps, readStoreStrict } = require('./lib/store')
    ;(async () => {
      const kept = await readForKeeps(() => readStoreStrict('team', []))
      const direct = await readStoreStrict('team', [])
      const from = Date.now()
      const silent = await readForKeeps(() => readStoreStrict('settings', {})).catch((err) => err.message)
      console.log(JSON.stringify({ kept, direct, seen, silent, waited: Date.now() - from < 12000 }))
      process.exit()
    })()`
  try {
    const out = await new Promise<string>((done, fail) => {
      execFile(path.resolve('node_modules/.bin/tsx'), ['-e', script], {
        env: { PATH: process.env.PATH, HOME: process.env.HOME, NODE_ENV: 'test',
          BLOB_READ_WRITE_TOKEN: 'vercel_blob_rw_test_none', VERCEL_BLOB_API_URL: `http://127.0.0.1:${port}` },
      }, (err, stdout, stderr) => err ? fail(new Error(stderr)) : done(stdout))
    })
    expect(JSON.parse(out)).toEqual({ kept: ['read'], direct: ['read'], seen: ['unset', 'no-store'],
      silent: 'Blob read failed for "settings": no answer in 10 s', waited: true })
  } finally {
    blob.closeAllConnections()
    blob.close()
  }
})
