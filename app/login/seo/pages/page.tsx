'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useSay } from '@/components/admin/lang'
import { LangPicker, Length, PageList, localePath, useAsked, useSeo, useUnsaved, wideScreen, GROWS, SaveBar } from '@/components/admin/seo/parts'
import { AREA, Blank, Button, FIELD, Icon, Labelled, PAGE, PageTitle, Panel, PanelHead, TILE, button, cx } from '@/components/admin/ui'
import { SITE_LOCALES, type SiteLocale } from '@/lib/locale'
import { resolveTitle, SITE_URL } from '@/lib/seo'
import { SEO_PAGES } from '@/lib/seoPages'
import { DESCRIPTION_GOOD, DESCRIPTION_MAX, TITLE_GOOD, TITLE_MAX } from '@/lib/seoSettings'

type Text = { title: string; description: string }
type Draft = Record<string, Partial<Record<SiteLocale, Text>>>

/**
 * The title and the description of every standing page, as they look in search.
 * The fields start with what the page says now. A text that is the site's own
 * is not stored: when the site's text is improved later, the page follows it.
 */
export default function SeoPagesPage() {
  const say = useSay()
  const { data, error, saving, save } = useSeo()
  const [chosen, setChosen] = useState<string>('')
  const [reading, setReading] = useState(false)
  const [lang, setLang] = useState<SiteLocale>('ru')
  const [draft, setDraft] = useState<Draft>({})
  useAsked(SEO_PAGES.map((p) => p.path), (p) => { setChosen(p); setReading(true) }, setLang)

  const own = (path: string, l: SiteLocale): Text => data?.own.texts[path]?.[l] ?? { title: '', description: '' }
  const now = (path: string, l: SiteLocale): Text => {
    const kept = data?.seo.pages[path]?.[l]
    return { title: kept?.title ?? own(path, l).title, description: kept?.description ?? own(path, l).description }
  }
  const at = (path: string, l: SiteLocale) => draft[path]?.[l] ?? now(path, l)
  const changed = SEO_PAGES.flatMap(({ path }) => SITE_LOCALES.filter((l) => {
    const d = draft[path]?.[l]
    return d && (d.title.trim() !== now(path, l).title || d.description.trim() !== now(path, l).description)
  }).map((l) => [path, l] as const))
  const dirty = changed.length > 0
  useUnsaved(dirty)

  const edit = (patch: Partial<Text>) => setDraft((d) => ({ ...d, [chosen]: { ...d[chosen], [lang]: { ...at(chosen, lang), ...patch } } }))

  const store = async () => {
    const pages: Record<string, Partial<Record<SiteLocale, Text>>> = {}
    for (const [path, l] of changed) {
      const t = at(path, l), mine = own(path, l)
      pages[path] = { ...pages[path], [l]: {
        title: t.title.trim() === mine.title ? '' : t.title.trim(),
        description: t.description.trim() === mine.description ? '' : t.description.trim(),
      } }
    }
    if (await save({ pages }, say('Saved: the pages on the site are new', 'Сохранено: страницы на сайте обновились'))) setDraft({})
  }

  if (error) return error
  const page = SEO_PAGES.find((p) => p.path === chosen)!
  const text = at(chosen, lang), mine = own(chosen, lang)
  const rewritten = text.title.trim() !== mine.title || text.description.trim() !== mine.description
  const title = text.title.trim() || mine.title, description = text.description.trim() || mine.description

  return (
    <div className={PAGE}>
      <PageTitle
        title={say('Titles and descriptions', 'Заголовки и описания')}
        hint={say('What people see about a page in Google and Yandex before they open it', 'Что человек видит о странице в Google и Яндексе до того, как её откроет')}
      />
      {!data ? <div className="grid gap-2 lg:grid-cols-[340px_minmax(0,1fr)]"><Blank className="h-[520px]" /><Blank className="h-[520px]" /></div> : (
        <div className="grid items-start gap-2 lg:grid-cols-[340px_minmax(0,1fr)]">
          <Panel as="div" flush className={cx('p-1', reading && 'max-lg:hidden')}>
            <PageList
              pages={SEO_PAGES}
              chosen={chosen}
              onChoose={(p) => { setChosen(p); setReading(true); if (!wideScreen()) window.scrollTo({ top: 0 }) }}
              note={(path) => {
                const written = SITE_LOCALES.filter((l) => data.seo.pages[path]?.[l]), edited = changed.some(([p]) => p === path)
                return edited ? <span className="text-adm-yellow-ink">{say('not saved', 'не сохранено')}</span> : written.length ? written.map((l) => l.toUpperCase()).join(' ') : null
              }}
            />
            <div className="p-3 pt-4">
              <p className="text-[12px] leading-relaxed text-adm-dim">{say('Projects and articles have these fields in their own forms.', 'У проектов и статей эти поля в их карточках.')}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Link href="/login/projects" className={button('calm')}>{say('Projects', 'Проекты')}</Link>
                <Link href="/login/insights" className={button('calm')}>{say('Insights', 'Статьи')}</Link>
              </div>
            </div>
          </Panel>

          <Panel className={cx('space-y-5 lg:sticky lg:top-[72px]', !reading && 'max-lg:hidden')}>
            <div>
              <Button look="calm" onClick={() => setReading(false)} className="mb-4 lg:hidden"><Icon name="caret-left" size={14} />{say('All pages', 'Все страницы')}</Button>
              <PanelHead
                title={say(...page.name)}
                hint={<a href={localePath(lang, chosen)} target="_blank" rel="noopener" className="inline-flex items-center gap-1 break-all underline decoration-adm-ink/25 underline-offset-4 transition-colors duration-150 hover:text-adm-ink">{localePath(lang, chosen)}<Icon name="arrow-up-right" size={11} /></a>}
                action={<LangPicker value={lang} onChange={setLang} />}
              />
            </div>

            <div className={cx(TILE, 'p-4 sm:p-5')} lang={lang}>
              <p className="mb-3 text-[12px] text-adm-dim" lang={undefined}>{say('In search results', 'Так в поиске')}</p>
              <p className="flex items-center gap-2.5 text-[13px] leading-tight text-adm-ink">
                {/* A background, so that a site without an icon shows an empty circle and not a broken picture. */}
                <span aria-hidden="true" style={{ backgroundImage: 'url(/api/favicon)' }} className="h-[26px] w-[26px] shrink-0 rounded-full bg-adm-pill bg-[length:18px_18px] bg-center bg-no-repeat" />
                <span className="min-w-0">MAZE Studio<span className="block truncate text-[12px] text-adm-dim">{SITE_URL.replace(/^https?:\/\//, '')}{localePath(lang, chosen).replace(/^\/$/, '').replace(/\//g, ' › ')}</span></span>
              </p>
              <p data-preview="title" className="mt-2.5 line-clamp-2 break-words text-[19px] leading-snug text-adm-blue-ink">{resolveTitle(title).full}</p>
              <p data-preview="description" className="mt-1 line-clamp-3 break-words text-[14px] leading-relaxed text-adm-soft">{description}</p>
            </div>

            <Labelled label={say('Title', 'Заголовок')} hint={<Length n={resolveTitle(title).full.length} good={TITLE_GOOD} long={['the end may be cut off', 'конец может не поместиться']} short={['there is room to say more', 'есть место сказать больше']} />}>
              <input value={text.title} onChange={(e) => edit({ title: e.target.value })} maxLength={TITLE_MAX} placeholder={mine.title} lang={lang} className={FIELD} />
            </Labelled>
            <Labelled label={say('Description', 'Описание')} hint={<Length n={description.length} good={DESCRIPTION_GOOD} long={['the end may be cut off', 'конец может не поместиться']} short={['there is room to say more', 'есть место сказать больше']} />}>
              <textarea value={text.description} onChange={(e) => edit({ description: e.target.value })} maxLength={DESCRIPTION_MAX} placeholder={mine.description} rows={4} lang={lang} className={cx(AREA, GROWS, 'min-h-[96px]')} />
            </Labelled>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="max-w-[62ch] text-[12px] leading-relaxed text-adm-dim">
                {say('What the page is about goes first, the city and the studio after it. “| MAZE Studio” is added by itself when the name is not in the title.', 'Сначала о чём страница, потом город и студия. «| MAZE Studio» добавится само, если названия в заголовке нет.')}
              </p>
              {rewritten && <Button look="calm" onClick={() => edit(mine)}><Icon name="arrow-u-up-left" size={15} />{say('Bring back the site’s text', 'Вернуть текст сайта')}</Button>}
            </div>
          </Panel>
        </div>
      )}
      <SaveBar shown={dirty} saving={saving} onSave={store} onUndo={() => setDraft({})} />
    </div>
  )
}
