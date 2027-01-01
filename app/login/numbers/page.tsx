'use client'

import { useAdminLang, useSay, useSpeak } from '@/components/admin/lang'
import { word, type Two } from '@/lib/admin/lang'
import { Blank, Button, FIELD, Labelled, PAGE, PageTitle, Panel, PanelHead, Switch, TILE, TILES, cx } from '@/components/admin/ui'
import { useCallback, useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { HeroStats } from '@/components/home/HeroStats'
import { AboutStats } from '@/components/about/AboutStats'
import { PreviewSwitches, SitePreview, type PreviewLang, type PreviewTheme } from '@/components/admin/SitePreview'
import {
  ABOUT_PAGE_STAT_IDS, HOME_STAT_IDS, isShown, localizeStats, statLabel,
  type HomeStat, type HomeStats, type StatId,
} from '@/lib/homeStats'
import { pluralRu } from '@/lib/utils'

/**
 * The studio's numbers: the strip under the homepage's first screen and
 * the row on the About page, each previewed by the component the site
 * uses, drawn from the draft. Years, projects and clients appear on both
 * pages, so they are edited once. Nothing reaches the site until "Save".
 */

// Each place's name here, and the captions it had first, as placeholders.
const PLACE: Record<StatId, { title: Two; ru: string; en: string }> = {
  projects:  { title: ['Projects', 'Проекты'], ru: 'Завершённых проектов', en: 'Projects completed' },
  clients:   { title: ['Clients', 'Клиенты'], ru: 'Довольных клиентов',   en: 'Happy clients' },
  years:     { title: ['Experience', 'Опыт'],    ru: 'Лет опыта',            en: 'Years of experience' },
  countries: { title: ['Countries', 'Страны'],  ru: 'Стран охвата',         en: 'Countries served' },
  awards:    { title: ['Awards', 'Награды'], ru: 'Наград',               en: 'Awards' },
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

export default function AdminNumbersPage() {
  const say = useSay()
  const speak = useSpeak()
  const [saved,  setSaved]  = useState<HomeStats | null>(null)
  const [draft,  setDraft]  = useState<HomeStats>({ stats: [] })
  const [saving, setSaving] = useState(false)
  const [lang,   setLang]   = useState<PreviewLang>(useAdminLang().lang)
  const [theme,  setTheme]  = useState<PreviewTheme>('light')
  const [mapCountries, setMapCountries] = useState<number | null>(null)

  const dirty = saved !== null && !same(saved, draft)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/home-stats', { cache: 'no-store' })
      if (!res.ok) throw new Error()
      const data = await res.json() as HomeStats
      setSaved(data)
      setDraft(data)
    } catch {
      toast.error(speak('The figures did not load', 'Не удалось загрузить цифры'))
    }
    // Only for the hint by "Countries"; the page works without it.
    fetch('/api/world-map', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((m: { countries?: unknown[] } | null) => { if (Array.isArray(m?.countries)) setMapCountries(m.countries.length) })
      .catch(() => {})
  }, [speak])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const edit = (id: StatId, patch: Partial<HomeStat>) =>
    setDraft((d) => ({ ...d, stats: d.stats.map((s) => (s.id === id ? { ...s, ...patch } : s)) }))

  const uncaptioned = draft.stats.some((s) => !(s.labelRu.trim() || s.labelEn.trim()))

  const save = async () => {
    if (uncaptioned) {
      toast.error(say('Every figure needs a caption', 'У каждой цифры должна быть подпись'))
      return
    }
    setSaving(true)
    try {
      const res  = await fetch('/api/home-stats', {
        method:  'PUT',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(draft),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error || say('Not saved', 'Не удалось сохранить'))
      setSaved(data as HomeStats)
      setDraft(data as HomeStats)
      toast.success(say('Saved: the figures on the site are new', 'Сохранено: цифры на сайте обновились'))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : say('Not saved', 'Не удалось сохранить'))
    } finally {
      setSaving(false)
    }
  }

  const homePreview  = useMemo(() => localizeStats(draft, lang, HOME_STAT_IDS), [draft, lang])
  const aboutPreview = useMemo(() => localizeStats(draft, lang, ABOUT_PAGE_STAT_IDS), [draft, lang])
  const stat = (id: StatId) => draft.stats.find((s) => s.id === id)
  const loading = saved === null

  return (
    <div className={PAGE}>
      <PageTitle
        title={say('Numbers', 'Цифры')}
        hint={say(
          'The studio’s figures on the homepage and on the About page: one figure is the same everywhere. They reach the site after Save.',
          'Цифры студии на главной и на странице «О нас»: одна цифра везде одна и та же. На сайт попадут после «Сохранить».',
        )}
        action={<>
          <PreviewSwitches lang={lang} onLang={setLang} theme={theme} onTheme={setTheme} />
          {dirty && <Button look="pill" onClick={() => { if (saved) setDraft(saved) }}>{say('Undo', 'Отменить')}</Button>}
          <Button onClick={save} disabled={!dirty || saving}>{saving ? say('Saving…', 'Сохраняю…') : dirty ? say('Save', 'Сохранить') : say('Saved', 'Сохранено')}</Button>
        </>}
      />

      <Panel flush className="p-1">
        <SectionTitle
          title={say('Homepage', 'Главная')}
          note={say('The strip at the foot of the first screen. The card in the About block shows the same figures.', 'Полоса внизу первого экрана. Те же цифры показывает карточка в блоке «О студии».')}
        />
        <div className="overflow-hidden rounded-adm">
          {/* The strip's top line parts it from the first screen on the site;
              here the card's own edge does that. */}
          <SitePreview theme={theme} className="[&>div]:border-t-0">
            {loading ? <div className="h-[120px] animate-pulse" /> : <HeroStats stats={homePreview} />}
          </SitePreview>
        </div>
        <div className={cx(TILES, 'mt-[3px] md:grid-cols-2 xl:grid-cols-4')}>
          {loading
            ? [...Array(4)].map((_, i) => <Blank key={i} className="h-72 !rounded-adm !bg-adm-card" />)
            : HOME_STAT_IDS.map((id) => {
                const s = stat(id)
                if (!s) return null
                return (
                  <StatCard key={id} stat={s} onEdit={(patch) => edit(id, patch)}>
                    {id === 'countries' && mapCountries !== null && mapCountries > 0 && s.value !== mapCountries && (
                      <button type="button" onClick={() => edit(id, { value: mapCountries })} className="mt-3 text-left text-[12px] leading-relaxed text-adm-soft underline underline-offset-4 transition-colors duration-150 hover:text-adm-ink">
                        {say(
                          `The world map has ${mapCountries} ${word('en', mapCountries, ['country', 'countries'], ['', '', ''])}: put ${mapCountries}`,
                          `На карте мира ${mapCountries} ${pluralRu(mapCountries, 'страна', 'страны', 'стран')}: подставить ${mapCountries}`,
                        )}
                      </button>
                    )}
                  </StatCard>
                )
              })}
        </div>
      </Panel>

      <Panel flush className="mt-2 p-1">
        <SectionTitle
          title={say('About page', 'Страница «О нас»')}
          note={say(
            'Years, projects and clients are the same as above. Only the fourth figure, Awards, belongs to this page alone: switched off, it leaves three in the row.',
            'Опыт, проекты и клиенты здесь те же, что на главной: правятся выше. Своя у страницы только четвёртая цифра, «Награды»: выключенная, она не показывается, и в ряду остаются три цифры.',
          )}
        />
        <div className="grid gap-[3px] xl:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]">
          <div className="min-w-0 overflow-hidden rounded-adm">
            {/* The row's bottom line parts it from the next block on the site. */}
            <SitePreview theme={theme} className="h-full [&>div]:border-b-0">
              {loading ? <div className="h-[160px] animate-pulse" /> : <AboutStats stats={aboutPreview} />}
            </SitePreview>
          </div>
          {!loading && stat('awards') && <StatCard stat={stat('awards')!} onEdit={(patch) => edit('awards', patch)} toggle />}
        </div>
      </Panel>
    </div>
  )
}

function SectionTitle({ title, note }: { title: string; note: string }) {
  return <PanelHead className="px-3 pb-4 pt-3 sm:px-4 sm:pt-4" title={title} hint={note} />
}

function StatCard({ stat: s, onEdit, toggle = false, children }: {
  stat:      HomeStat
  onEdit:    (patch: Partial<HomeStat>) => void
  /** Offer a switch that takes the number off the site. */
  toggle?:   boolean
  children?: React.ReactNode
}) {
  const say = useSay()
  const missing = !(s.labelRu.trim() || s.labelEn.trim())
  const on      = isShown(s)
  const title   = say(...PLACE[s.id].title)
  const wrong   = missing ? '!border-adm-red' : undefined
  return (
    <div className={cx(TILE, 'flex flex-col p-4')}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <p className="text-[15px] text-adm-ink">{title}</p>
        {toggle
          ? <Switch on={on} onChange={(v) => onEdit({ visible: v })} label={say(`${title}: show on the site`, `${title}: показывать на сайте`)} />
          : <p className="text-[30px] font-extralight leading-none tracking-[-0.045em] text-adm-ink">{s.value}{s.suffix}</p>}
      </div>

      {toggle && !on && (
        <p className="-mt-1 mb-4 text-[12px] leading-relaxed text-adm-dim">
          {say('Not on the site. Switch it on when there is something to show: the number and the captions are kept.', 'Не показывается на сайте. Включите, когда будет что показать: число и подписи сохранятся.')}
        </p>
      )}

      {/* Switched off, the fields stay editable, only quieter. */}
      <div className={cx('space-y-3 transition-opacity duration-200', !on && 'opacity-60')}>
        <div className="grid grid-cols-[1fr_88px] gap-2">
          <Labelled label={say('Number', 'Число')}>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={1_000_000}
              step={1}
              value={s.value}
              onChange={(e) => {
                const n = Math.floor(Number(e.target.value))
                onEdit({ value: Number.isFinite(n) ? Math.min(1_000_000, Math.max(0, n)) : 0 })
              }}
              className={cx(FIELD, 'tabular-nums')}
            />
          </Labelled>
          <Labelled label={say('After it', 'После')}>
            <input value={s.suffix} onChange={(e) => onEdit({ suffix: e.target.value })} maxLength={4} placeholder="+" className={FIELD} />
          </Labelled>
        </div>
        <Labelled label={say('Caption in Russian', 'Подпись по-русски')}>
          <input value={s.labelRu} onChange={(e) => onEdit({ labelRu: e.target.value })} maxLength={40} placeholder={PLACE[s.id].ru} className={cx(FIELD, wrong)} />
        </Labelled>
        <Labelled label={say('Caption in English', 'Подпись по-английски')}>
          <input value={s.labelEn} onChange={(e) => onEdit({ labelEn: e.target.value })} maxLength={40} placeholder={PLACE[s.id].en} className={cx(FIELD, wrong)} />
        </Labelled>
        {/* Empty, the site shows the placeholder: the default Uzbek caption,
            or the Russian one once that was rewritten. */}
        <Labelled label={say('Caption in Uzbek', 'Подпись по-узбекски')}>
          <input value={s.labelUz ?? ''} onChange={(e) => onEdit({ labelUz: e.target.value || undefined })} maxLength={40} placeholder={statLabel({ ...s, labelUz: '' }, 'uz')} className={FIELD} />
        </Labelled>
      </div>

      {children}
    </div>
  )
}
