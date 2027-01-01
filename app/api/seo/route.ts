import { NextRequest, NextResponse } from 'next/server'
import { getAdminSession } from '@/lib/auth'
import { adminText } from '@/lib/admin/lang.server'
import { localePair, notifyIndexNow } from '@/lib/indexing'
import { SITE_LOCALES, type SiteLocale } from '@/lib/locale'
import { ownQuestions, ownText } from '@/lib/pageTexts'
import { resolveTitle } from '@/lib/seo'
import { codeProblem } from '@/lib/siteCode'
import { SEO_PAGES } from '@/lib/seoPages'
import type { SeoOwn, SeoSettings } from '@/lib/seoSettings'
import { getSeo, updateSeo } from '@/lib/seoStore'
import { SeoChangeSchema, type SeoChange } from '@/lib/validation'

export const dynamic = 'force-dynamic'

const perLocale = <T,>(read: (l: SiteLocale) => T) => Object.fromEntries(SITE_LOCALES.map((l) => [l, read(l)])) as Record<SiteLocale, T>

function own(): SeoOwn {
  const texts: SeoOwn['texts'] = {}, faq: SeoOwn['faq'] = {}
  for (const { path } of SEO_PAGES) {
    texts[path] = perLocale((l) => {
      const t = ownText(path, l)
      return { title: t ? resolveTitle(t.title).full : '', description: t?.description ?? '' }
    })
    if (ownQuestions(path, 'en').length) faq[path] = perLocale((l) => ownQuestions(path, l))
  }
  return { texts, faq }
}

const signedOut = () => NextResponse.json({ error: adminText('You have been signed out. Sign in again.', 'Сессия закончилась. Войдите заново.') }, { status: 401 })

export async function GET() {
  if (!(await getAdminSession())) return signedOut()
  try {
    // Strict: shown as empty, it would be saved as empty.
    return NextResponse.json({ seo: await getSeo({ strict: true }), own: own() })
  } catch (err) {
    console.error('[seo GET]', err)
    return NextResponse.json({ error: adminText('The settings did not load', 'Не удалось загрузить настройки') }, { status: 503 })
  }
}

/** Only what is in `change`, over what is stored by now. */
function apply(now: SeoSettings, change: SeoChange): SeoSettings {
  const next: SeoSettings = { ...now, pages: { ...now.pages }, faq: { ...now.faq } }
  for (const [path, byLocale] of Object.entries(change.pages ?? {})) next.pages[path] = { ...next.pages[path], ...byLocale }
  for (const [path, byLocale] of Object.entries(change.faq ?? {})) {
    const page = { ...next.faq[path] }
    for (const l of SITE_LOCALES) {
      const list = byLocale?.[l]
      if (list === null) delete page[l]
      else if (list) page[l] = list
    }
    next.faq[path] = page
  }
  if (change.closedBots) next.closedBots = change.closedBots
  if (change.llms !== undefined) next.llms = change.llms
  if (change.code) next.code = change.code
  return next
}

export async function PUT(req: NextRequest) {
  if (!(await getAdminSession())) return signedOut()
  const parsed = SeoChangeSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success || !Object.keys(parsed.data).length) {
    return NextResponse.json({ error: adminText('Some fields are filled in wrong', 'Некоторые поля заполнены неверно') }, { status: 400 })
  }
  const change = parsed.data

  if (change.code) {
    for (const [field, name] of [['head', 'Head'], ['bodyStart', 'Body, 1'], ['bodyEnd', 'Body, 2']] as const) {
      const problem = codeProblem(change.code[field], field === 'head' ? 'head' : 'body')
      if (problem) return NextResponse.json({ error: `${name}, ${adminText(`line ${problem.line}: ${problem.says[0]}`, `строка ${problem.line}: ${problem.says[1]}`)}` }, { status: 400 })
    }
  }

  try {
    const seo = await updateSeo((now) => apply(now, change))
    // The pages rebuild by their tag (lib/store); search engines are told which ones to read again.
    const touched = [...new Set([...Object.keys(change.pages ?? {}), ...Object.keys(change.faq ?? {})])]
    if (touched.length) void notifyIndexNow(touched.flatMap((path) => localePair(path)))
    return NextResponse.json({ seo })
  } catch (err) {
    console.error('[seo PUT]', err)
    return NextResponse.json({ error: adminText('Could not save', 'Не удалось сохранить') }, { status: 500 })
  }
}
