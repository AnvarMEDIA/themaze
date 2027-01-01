import { test, expect, type Page } from '@playwright/test'
import { AI_BOTS } from '../../lib/aiBots'
import { robotsText } from '../../lib/robots'
import { codeHints, codeProblem, headElements } from '../../lib/siteCode'
import { completeSeo, NO_SEO, pageTextFor, questionsFor } from '../../lib/seoSettings'
import { SEO_PAGES } from '../../lib/seoPages'
import { SIGNED_IN, signIn } from './financeSession'

/** What is written in the panel's SEO section, and what the site makes of it. */

test.describe('the rules', () => {
  test.skip(({ isMobile }) => isMobile, 'pure functions: once is enough')

  test('a counter’s code is accepted as its maker gives it', () => {
    const ga = `<!-- Google tag (gtag.js) -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-ABC123"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  if (1 < 2) gtag('js', new Date());
</script>
<meta name="google-site-verification" content="a>b">`
    expect(codeProblem(ga, 'head')).toBeNull()
    expect(headElements(ga).map((e) => e.tag)).toEqual(['script', 'script', 'meta'])
    expect(headElements(ga)[0].attrs).toEqual({ async: true, src: 'https://www.googletagmanager.com/gtag/js?id=G-ABC123' })
    expect(headElements(ga)[1].inner).toContain('1 < 2')
    expect(headElements(ga)[2].attrs.content).toBe('a>b')
    const pixel = `<script>!function(f){f.fbq=1}(window);</script>
<noscript><img height="1" width="1" style="display:none" src="https://www.facebook.com/tr?id=1&ev=PageView&noscript=1"/></noscript>`
    expect(codeProblem(pixel, 'head')).toBeNull()
    expect(codeProblem(pixel, 'body')).toBeNull()
    expect(codeProblem('<div id="chat"><svg viewBox="0 0 1 1"><title>Chat</title><path d="M0 0"/></svg><br><img src="/a.png"></div>', 'body')).toBeNull()
    expect(codeProblem('', 'head')).toBeNull()
  })

  test('what would break every page is refused, and the line is named', () => {
    const refused = (code: string, place: 'head' | 'body') => codeProblem(code, place)
    expect(refused('<meta name="a" content="b">\n\n<script>alert(1)', 'head')).toMatchObject({ line: 3 })
    expect(refused('<div>\n<p>text</div>', 'body')).toMatchObject({ line: 2 })
    expect(refused('<div>', 'body')?.says[0]).toContain('</div>')
    expect(refused('</div>', 'body')).not.toBeNull()
    expect(refused('<!-- open', 'body')).not.toBeNull()
    expect(refused('<script src="x', 'head')).not.toBeNull()
    for (const code of ['<title>x</title>', '<base href="/">', '<head><meta name="a"></head>', 'text', '<div></div>',
      '<meta name="robots" content="noindex">', '<META NAME="Googlebot" content="noindex">', '<link rel="canonical" href="https://x">',
      '<link rel="alternate" hreflang="en" href="https://x">', '<meta http-equiv="refresh" content="0;url=https://x">', '<script onload="x()" src="https://x"></script>']) {
      expect(refused(code, 'head'), code).not.toBeNull()
    }
    for (const code of ['<body>', '<html>', '<title>x</title>', '<meta name="robots" content="noindex">']) expect(refused(code, 'body'), code).not.toBeNull()
  })

  test('a counter the site already has is pointed out', () => {
    expect(codeHints("j.src='https://www.googletagmanager.com/gtm.js?id='+i")).toHaveLength(1)
    expect(codeHints('<script src="https://mc.yandex.ru/metrika/tag.js"></script>')).toHaveLength(1)
    expect(codeHints("gtag('config', 'G-XXXXXXXXXX')")).toHaveLength(1)
    expect(codeHints('<script src="https://www.googletagmanager.com/gtag/js?id=G-1"></script>')).toHaveLength(0)
  })

  test('what is stored reads whatever its shape, and an empty part changes nothing', () => {
    expect(completeSeo(null)).toEqual(NO_SEO)
    const s = completeSeo({
      pages: { about: { ru: { title: ' О нас ', description: '' }, en: { title: '' }, fr: { title: 'x' } } },
      faq: { about: { ru: [{ q: 'Кто?', a: 'Мы.' }, { q: '', a: 'x' }], uz: [] } },
      closedBots: ['GPTBot', 'GPTBot', 'Nobody'], llms: 5, code: { on: 'yes', head: '<meta>' },
    })
    expect(s.pages).toEqual({ about: { ru: { title: 'О нас' } } })
    expect(s.closedBots).toEqual(['GPTBot'])
    expect(s.llms).toBe('')
    expect(s.code).toEqual({ on: false, head: '<meta>', bodyStart: '', bodyEnd: '' })
    expect(pageTextFor(s, '/about/', 'ru')).toEqual({ title: 'О нас' })
    expect(pageTextFor(s, 'about', 'en')).toEqual({})
    expect(questionsFor(s, 'about', 'ru')).toHaveLength(1)
    expect(questionsFor(s, 'about', 'uz')).toEqual([])
    expect(questionsFor(s, 'about', 'en')).toBeUndefined()
  })

  test('a closed crawler gets a group of its own in robots.txt, the rest keep theirs', () => {
    const groups = (closed: string[]) => robotsText('https://x', closed).split('\n\n').filter((g) => g.includes('User-Agent'))
    expect(groups([])).toHaveLength(2)
    const [all, open, shut] = groups(['ClaudeBot'])
    expect(all).toContain('User-Agent: *')
    expect(open).not.toContain('ClaudeBot')
    expect(open).toContain('User-Agent: GPTBot')
    expect(shut.split('\n')).toEqual(['User-Agent: ClaudeBot', 'User-Agent: anthropic-ai', 'User-Agent: Claude-Web', 'Disallow: /'])
    expect(groups(AI_BOTS.map((b) => b.id))).toHaveLength(2)
    expect(new Set(AI_BOTS.flatMap((b) => b.names)).size).toBe(AI_BOTS.flatMap((b) => b.names).length)
  })
})

test.describe('the site', () => {
  test.skip(({ isMobile }) => isMobile, 'the same HTML')
  test.skip(!SIGNED_IN, 'needs JWT_SECRET and a server on this machine')
  test.describe.configure({ mode: 'serial' })

  const change = async (page: Page, data: object) => {
    const res = await page.request.put('/api/seo', { data })
    expect(res.status(), await res.text()).toBe(200)
  }
  const html = async (page: Page, path: string) => (await page.request.get(path)).text()
  const titleOf = (text: string) => /<title>([^<]*)<\/title>/.exec(text)?.[1].replace(/&amp;/g, '&').replace(/&#x27;/g, '’')

  test.beforeEach(({ page }) => signIn(page))
  test.afterAll(async ({ browser }) => {
    const page = await browser.newPage()
    await signIn(page)
    await change(page, {
      pages: { 'legal/cookies': { uz: { title: '', description: '' } } },
      faq: { internship: { uz: null }, 'services/motion': { uz: null } },
      llms: '', code: { on: false, head: '', bodyStart: '', bodyEnd: '' },
    })
    await page.close()
  })

  test('only somebody signed in reads or changes it', async ({ playwright, baseURL }) => {
    const stranger = await playwright.request.newContext({ baseURL })
    expect((await stranger.get('/api/seo')).status()).toBe(401)
    expect((await stranger.put('/api/seo', { data: { llms: 'x' } })).status()).toBe(401)
    await stranger.dispose()
  })

  test('the panel shows every page’s own title and description as the page has them', async ({ page }) => {
    const { own } = await (await page.request.get('/api/seo')).json()
    expect(Object.keys(own.texts)).toHaveLength(SEO_PAGES.length)
    for (const { path } of SEO_PAGES) {
      for (const l of ['en', 'ru', 'uz'] as const) {
        const res = await page.request.get(`${l === 'en' ? '' : `/${l}`}/${path}`)
        // An empty category is kept out of search and has no texts; the same with a closed intake or no articles.
        const text = await res.text()
        if (res.status() !== 200 || /<meta name="robots" content="noindex/.test(text)) continue
        expect(titleOf(text), `${l} /${path}`).toBe(own.texts[path][l].title.replace(/'/g, '’'))
        expect(own.texts[path][l].description.length, `${l} /${path}`).toBeGreaterThan(40)
      }
    }
  })

  test('a title and a description written in the panel are the page’s, and its own come back', async ({ page }) => {
    const before = titleOf(await html(page, '/uz/legal/cookies'))
    await change(page, { pages: { 'legal/cookies': { uz: { title: 'Sinov sarlavhasi', description: 'Sinov tavsifi.' } } } })
    const text = await html(page, '/uz/legal/cookies')
    expect(titleOf(text)).toBe('Sinov sarlavhasi | MAZE Studio')
    expect(text).toContain('<meta name="description" content="Sinov tavsifi."/>')
    expect(text).toContain('<meta property="og:title" content="Sinov sarlavhasi | MAZE Studio"/>')
    expect(await html(page, '/uz/legal/cookies.md')).toContain('Sinov sarlavhasi')
    expect(titleOf(await html(page, '/ru/legal/cookies'))).not.toContain('Sinov')
    await change(page, { pages: { 'legal/cookies': { uz: { title: '', description: '' } } } })
    expect(titleOf(await html(page, '/uz/legal/cookies'))).toBe(before)
  })

  test('questions: written ones on a page that had none, an empty list where there were some', async ({ page }) => {
    await change(page, { faq: { internship: { uz: [{ q: 'Sinov savoli?', a: 'Sinov javobi.' }] }, 'services/motion': { uz: [] } } })
    const text = await html(page, '/uz/internship')
    expect(text).toContain('Sinov savoli?')
    expect(text).toMatch(/"@type":"FAQPage"[^]*Sinov javobi/)
    expect(await html(page, '/uz/internship.md')).toContain('### Sinov savoli?')
    expect(await html(page, '/uz/services/motion')).not.toContain('FAQPage')
    expect(await html(page, '/ru/services/motion')).toContain('FAQPage')
    await change(page, { faq: { internship: { uz: null }, 'services/motion': { uz: null } } })
    expect(await html(page, '/uz/internship')).not.toContain('Sinov savoli?')
    expect(await html(page, '/uz/services/motion')).toContain('FAQPage')
  })

  test('a note for assistants is in both llms files', async ({ page }) => {
    await change(page, { llms: '- Sinov: note' })
    for (const file of ['/llms.txt', '/llms-full.txt']) expect(await html(page, file)).toContain('## More from the studio\n- Sinov: note')
    await change(page, { llms: '' })
    expect(await html(page, '/llms.txt')).not.toContain('More from the studio')
  })

  test('code runs on the public pages, breaks nothing there, and never reaches the panel', async ({ page }) => {
    await change(page, {
      code: {
        on: true,
        head: `<meta name="seo-test" content="yes">\n<link rel="preconnect" href="https://example.com" crossorigin>\n<script async data-x="1">window.seoHead = (window.seoHead || 0) + 1; document.head.appendChild(document.createElement('style')).textContent = '.seo-test{}'</script>`,
        bodyStart: `<div id="seo-start" hidden>a</div><script>document.getElementById('seo-start').insertAdjacentHTML('afterend', '<i hidden>added</i>')</script>`,
        bodyEnd: `<script>window.seoEnd = (window.seoEnd || 0) + 1; document.body.appendChild(document.createElement('div')).id = 'seo-chat'</script>`,
      },
    })
    const said: string[] = []
    page.on('console', (m) => { if (m.type() === 'error') said.push(m.text()) })
    page.on('pageerror', (e) => said.push(e.message))
    const text = await html(page, '/ru/legal/terms')
    expect(text).toMatch(/<head>[^]*<meta name="seo-test" content="yes"\/?>[^]*<\/head>/)
    expect(text.indexOf('seo-start')).toBeGreaterThan(text.indexOf('<body'))

    await page.goto('/ru/legal/terms')
    await page.waitForLoadState('networkidle').catch(() => {})
    const ran = () => page.evaluate(() => {
      const w = window as unknown as { seoHead: number; seoEnd: number }
      return [w.seoHead, w.seoEnd, document.querySelectorAll('#seo-start + i').length, document.querySelectorAll('#seo-chat').length]
    })
    expect(await ran()).toEqual([1, 1, 1, 1])
    // Going to another page of the site keeps it, and does not run it again.
    await page.locator('footer a[href="/ru/legal/privacy"]').first().click()
    await expect(page).toHaveURL(/privacy/)
    expect(await ran()).toEqual([1, 1, 1, 1])
    expect(said.filter((s) => /hydrat|react|minified/i.test(s))).toEqual([])

    for (const path of ['/login', '/login/settings']) expect(await html(page, path)).not.toContain('seo-test')

    // Switched off, it stays in the panel and leaves the site.
    const { seo } = await (await page.request.get('/api/seo')).json()
    await change(page, { code: { ...seo.code, on: false } })
    expect(await html(page, '/ru/legal/terms')).not.toContain('seo-test')
  })

  test('code with a mistake is not saved, and the answer says where it is', async ({ page }) => {
    const res = await page.request.put('/api/seo', { data: { code: { on: true, head: '<meta name="a">\n<script>1', bodyStart: '', bodyEnd: '' } } })
    expect(res.status()).toBe(400)
    expect((await res.json()).error).toMatch(/^Head, .*2/)
    for (const data of [{}, { pages: { nowhere: { en: { title: 'x', description: '' } } } }, { closedBots: ['Nobody'] }, { extra: 1 }]) {
      expect((await page.request.put('/api/seo', { data })).status(), JSON.stringify(data)).toBe(400)
    }
  })

  test('the panel keeps the strict list of addresses; the public pages may load a pasted service', async ({ page }) => {
    const policy = async (path: string) => (await page.request.get(path)).headers()['content-security-policy']
    for (const path of ['/login', '/login/settings', '/login/seo/code']) expect(await policy(path), path).not.toMatch(/(script|connect)-src[^;]* https:( |;)/)
    const open = await policy('/ru')
    expect(open).toMatch(/script-src[^;]* https:/)
    for (const rule of ["object-src 'none'", "frame-ancestors 'none'", "form-action 'self'", "base-uri 'self'"]) expect(open).toContain(rule)
  })
})
