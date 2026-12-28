import { test, expect } from '@playwright/test'

for (const slug of ['privacy', 'terms', 'cookies'] as const) {
  test(`legal page /${slug} renders its heading`, async ({ page }) => {
    await page.goto(`/legal/${slug}`)
    await expect(page.locator('h1')).toBeVisible()
    await expect(page.locator('h1')).not.toBeEmpty()
  })
}

test('a legal document links to the others in its own language, on the page and in its Markdown', async ({ request }) => {
  for (const locale of ['en', 'ru', 'uz'] as const) {
    const prefix = locale === 'en' ? '' : `/${locale}`
    for (const [doc, other] of [['privacy', 'cookies'], ['cookies', 'privacy']] as const) {
      const html = await (await request.get(`${prefix}/legal/${doc}`)).text()
      const body = html.slice(html.indexOf('prose-mdx'), html.indexOf('</article>'))
      const links = [...body.matchAll(/href="(\/[^"]*legal\/[^"]*)"/g)].map((m) => m[1])
      expect(links, `${locale} ${doc}`).toEqual([`${prefix}/legal/${other}`])
      const md = await (await request.get(`${prefix}/legal/${doc}.md`)).text()
      expect(md, `${locale} ${doc}.md`).toContain(`](${prefix}/legal/${other})`)
    }
  }
})
