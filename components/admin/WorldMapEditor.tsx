'use client'

import { useAdminLang, useSay, useSpeak } from '@/components/admin/lang'
import { Blank, Button, FIELD, IconButton, Labelled, PAGE, PageTitle, Panel, PanelHead, SelectField, TILE, cx } from '@/components/admin/ui'
import { word } from '@/lib/admin/lang'
import { tone } from '@/lib/admin/theme'
import {
  useCallback, useEffect, useMemo, useRef, useState,
  type MouseEvent, type PointerEvent,
} from 'react'
import toast from 'react-hot-toast'
import { PreviewSwitches, SitePreview, type PreviewLang, type PreviewTheme } from './SitePreview'
import { MotionProvider } from '@/components/motion/MotionProvider'
import { WorldMapSection } from '@/components/home/WorldMapSection'
import {
  COUNTRIES, countryByCode, countryDotsPath, sectionCountries,
  type MapCity, type MapCountry, type WorldMapData,
} from '@/lib/geo/mapData'
import { PRESET_CITIES, type PresetCity } from '@/lib/geo/cities'
import { MAP_COLS, MAP_ROWS, fromMap } from '@/lib/geo/projection'
import dots from '@/lib/geo/world-dots.json'

/**
 * The admin's "World map" page: the homepage section itself, drawn with the
 * site's colours from the draft being edited, and the list that drives it.
 * Nothing reaches the site until "Save".
 *
 * On the map: click a country to add it; with "Point on the map" chosen in
 * a country's card, a click places a city.
 */

interface Copy { heading: string }

type Pick =
  | { kind: 'new-city';     code: string }
  | { kind: 'move-city';    code: string; id: string }
  | { kind: 'move-country'; code: string }
  | null

// Which country each dot of the map belongs to, for clicks.
const CELL_OWNER = (() => {
  const owner = new Map<number, string>()
  for (const [code, cells] of Object.entries(dots.countries as Record<string, number[]>)) {
    for (const cell of cells) owner.set(cell, code)
  }
  return owner
})()

const DOT_COUNT = (code: string) => (dots.countries as Record<string, number[]>)[code]?.length ?? 0

/** The country under a point of the map (percent), or next to it, within a dot. */
function countryAt(x: number, y: number): string | null {
  const fx = (x / 100) * MAP_COLS
  const fy = (y / 100) * MAP_ROWS
  let best: string | null = null
  let bestDistance = 1.2
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const r = Math.floor(fy) + dr
      const c = Math.floor(fx) + dc
      if (r < 0 || r >= MAP_ROWS || c < 0 || c >= MAP_COLS) continue
      const code = CELL_OWNER.get(r * MAP_COLS + c)
      if (!code) continue
      const d = Math.hypot(fx - (c + 0.5), fy - (r + 0.5))
      if (d < bestDistance) { bestDistance = d; best = code }
    }
  }
  return best
}

function pointIn(e: { clientX: number; clientY: number; currentTarget: Element }) {
  const r = e.currentTarget.getBoundingClientRect()
  return {
    x: Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100)),
    y: Math.min(100, Math.max(0, ((e.clientY - r.top) / r.height) * 100)),
  }
}

const norm = (s: string) =>
  s.toLowerCase().replace(/ё/g, 'е').normalize('NFD').replace(/[̀-ͯ]/g, '').trim()

/** Matches at the start of a word first, then anywhere. */
function rank(q: string, ...names: string[]): number {
  let best = 0
  for (const name of names) {
    const n = norm(name)
    if (n.startsWith(q)) return 3
    if (n.split(/[\s-]+/).some((w) => w.startsWith(q))) best = Math.max(best, 2)
    else if (n.includes(q)) best = Math.max(best, 1)
  }
  return best
}

const newCityId = () => `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
const fmt = (n: number) => n.toFixed(2)
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

export function WorldMapEditor({ copy }: { copy: Record<PreviewLang, Copy> }) {
  const { lang: own, say } = useAdminLang()
  const speak = useSpeak()
  const [saved,   setSaved]   = useState<WorldMapData | null>(null)
  const [draft,   setDraft]   = useState<WorldMapData>({ countries: [] })
  const [saving,  setSaving]  = useState(false)
  const [lang,    setLang]    = useState<PreviewLang>(useAdminLang().lang)
  const [theme,   setTheme]   = useState<PreviewTheme>('light')
  const [pick,    setPick]    = useState<Pick>(null)
  const [query,   setQuery]   = useState('')
  const [hoverCode, setHoverCode] = useState<string | null>(null)
  const [selected,  setSelected]  = useState<string | null>(null)
  const [focusCity, setFocusCity] = useState<string | null>(null)

  const mapRef     = useRef<HTMLDivElement>(null)
  const tipRef     = useRef<HTMLDivElement>(null)
  const tipTextRef = useRef<HTMLSpanElement>(null)
  const hoverRef   = useRef<string | null>(null)

  const dirty = saved !== null && !same(saved, draft)

  /* ── Load ─────────────────────────────────────────────────────────────── */

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/world-map', { cache: 'no-store' })
      if (!res.ok) throw new Error()
      const data = await res.json() as WorldMapData
      setSaved(data)
      setDraft(data)
    } catch {
      toast.error(speak('Could not load the map', 'Не удалось загрузить карту'))
    }
    // The language of the panel changes the words, not what is loaded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speak])

  useEffect(() => { load() }, [load])

  // Leaving with unsaved changes asks first.
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  // Esc leaves the "place on the map" mode.
  useEffect(() => {
    if (!pick) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setPick(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pick])

  /** A country or a city in the language of the panel, or in the one it has. */
  const named = (v: { nameRu: string; nameEn: string }) => (own === 'ru' ? v.nameRu || v.nameEn : v.nameEn || v.nameRu)

  /* ── Edits ────────────────────────────────────────────────────────────── */

  const editCountries = (fn: (list: MapCountry[]) => MapCountry[]) =>
    setDraft((d) => ({ ...d, countries: fn(d.countries) }))

  const editCountry = (code: string, fn: (c: MapCountry) => MapCountry) =>
    editCountries((list) => list.map((c) => (c.code === code ? fn(c) : c)))

  const has = (code: string) => draft.countries.some((c) => c.code === code)

  const addCountry = (code: string) => {
    const c = countryByCode(code)
    if (!c || has(code)) return
    editCountries((list) => [...list, { code, nameEn: c.en, nameRu: c.ru, lat: c.lat, lng: c.lng, cities: [] }])
    setSelected(code)
  }

  const addPresetCity = (city: PresetCity) => {
    if (draft.countries.some((c) => c.cities.some((x) => x.id === city.id))) {
      toast(say(`${city.nameEn} is on the map already`, `${city.nameRu} уже на карте`))
      return
    }
    const entry: MapCity = { id: city.id, nameEn: city.nameEn, nameRu: city.nameRu, lat: city.lat, lng: city.lng }
    const country = countryByCode(city.country)
    editCountries((list) => {
      if (list.some((c) => c.code === city.country)) {
        return list.map((c) => (c.code === city.country ? { ...c, cities: [...c.cities, entry] } : c))
      }
      if (!country) return list
      return [...list, {
        code: city.country, nameEn: country.en, nameRu: country.ru, lat: country.lat, lng: country.lng, cities: [entry],
      }]
    })
    setSelected(city.country)
  }

  const removeCountry = (c: MapCountry) => {
    const name = named(c)
    if (c.cities.length > 0 && !confirm(say(`Take “${name}” off the map together with its cities?`, `Убрать «${name}» с карты вместе с городами?`))) return
    editCountries((list) => list.filter((x) => x.code !== c.code))
    if (pick?.code === c.code) setPick(null)
  }

  const moveCountry = (index: number, by: -1 | 1) =>
    editCountries((list) => {
      const next = [...list]
      const [item] = next.splice(index, 1)
      next.splice(index + by, 0, item)
      return next
    })

  const editCity = (code: string, id: string, patch: Partial<MapCity>) =>
    editCountry(code, (c) => ({ ...c, cities: c.cities.map((x) => (x.id === id ? { ...x, ...patch } : x)) }))

  const removeCity = (code: string, id: string) => {
    editCountry(code, (c) => ({ ...c, cities: c.cities.filter((x) => x.id !== id) }))
    if (pick?.kind === 'move-city' && pick.id === id) setPick(null)
  }

  const startPick = (next: Pick) => {
    setPick(next)
    mapRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  /* ── The map under the pointer ────────────────────────────────────────── */

  const onMapMove = (e: PointerEvent<HTMLDivElement>) => {
    const { x, y } = pointIn(e)
    const code = pick ? null : countryAt(x, y)
    if (code !== hoverRef.current) {
      hoverRef.current = code
      setHoverCode(code)
    }
    // The tooltip follows the pointer without re-rendering the page.
    if (tipRef.current) {
      tipRef.current.style.left = `${x}%`
      tipRef.current.style.top  = `${y}%`
    }
    if (pick && tipTextRef.current) {
      const { lat, lng } = fromMap(x, y)
      tipTextRef.current.textContent = `${fmt(lat)}°, ${fmt(lng)}°`
    }
  }

  const onMapLeave = () => {
    hoverRef.current = null
    setHoverCode(null)
    if (tipRef.current) tipRef.current.style.left = '-999%'
  }

  const onMapClick = (e: MouseEvent<HTMLDivElement>) => {
    const { x, y } = pointIn(e)
    if (pick) {
      const { lat, lng } = fromMap(x, y)
      if (pick.kind === 'new-city') {
        const id = newCityId()
        editCountry(pick.code, (c) => ({ ...c, cities: [...c.cities, { id, nameEn: '', nameRu: '', lat, lng }] }))
        setFocusCity(id)
      } else if (pick.kind === 'move-city') {
        editCity(pick.code, pick.id, { lat, lng })
      } else {
        editCountry(pick.code, (c) => ({ ...c, lat, lng }))
      }
      setSelected(pick.code)
      setPick(null)
      return
    }
    const code = countryAt(x, y)
    if (!code) return
    if (has(code)) {
      setSelected(code)
      document.getElementById(`map-country-${code}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    } else {
      addCountry(code)
    }
  }

  /* ── Save ─────────────────────────────────────────────────────────────── */

  const unnamed = draft.countries.some((c) => !(c.nameRu || c.nameEn) || c.cities.some((x) => !(x.nameRu || x.nameEn)))

  const save = async () => {
    if (unnamed) {
      toast.error(say('Every country and city needs a name', 'У каждой страны и города должно быть название'))
      return
    }
    setSaving(true)
    try {
      const res  = await fetch('/api/world-map', {
        method:  'PUT',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(draft),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error || say('Could not save', 'Не удалось сохранить'))
      setSaved(data as WorldMapData)
      setDraft(data as WorldMapData)
      toast.success(say('Saved: the map on the site is updated', 'Сохранено: карта на сайте обновилась'))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : say('Could not save', 'Не удалось сохранить'))
    } finally {
      setSaving(false)
    }
  }

  /* ── Derived ──────────────────────────────────────────────────────────── */

  const preview = useMemo(() => sectionCountries(draft, lang), [draft, lang])

  const results = useMemo(() => {
    const q = norm(query)
    if (!q) return { countries: [], cities: [] }
    const countries = COUNTRIES
      .map((c) => ({ c, r: c.code.toLowerCase() === q ? 4 : rank(q, c.ru, c.en) }))
      .filter((x) => x.r > 0)
      .sort((a, b) => b.r - a.r)
      .slice(0, 6)
      .map((x) => x.c)
    const cities = PRESET_CITIES
      .map((c) => ({ c, r: rank(q, c.nameRu, c.nameEn) }))
      .filter((x) => x.r > 0)
      .sort((a, b) => b.r - a.r)
      .slice(0, 6)
      .map((x) => x.c)
    return { countries, cities }
  }, [query])

  const cityIds = useMemo(
    () => new Set(draft.countries.flatMap((c) => c.cities.map((x) => x.id))),
    [draft],
  )

  const pickCountry = pick ? draft.countries.find((c) => c.code === pick.code) : undefined
  const pickName = pickCountry ? named(pickCountry) : pick?.code
  const pickHint = !pick ? '' :
    pick.kind === 'new-city'  ? say(`Click where the new city is (${pickName})`, `Нажмите на карте, где находится новый город (${pickName})`) :
    pick.kind === 'move-city' ? say('Click where to move the city', 'Нажмите на карте, куда переставить город') :
                                say(`Click where to put the country’s mark (${pickName})`, `Нажмите, где поставить метку страны (${pickName})`)

  const hoverCountry = hoverCode ? countryByCode(hoverCode) : undefined

  /* ── Render ───────────────────────────────────────────────────────────── */

  return (
    <div className={PAGE}>
      {/* The admin forces the default cursor everywhere; the map needs its own. */}
      <style>{`
        .map-edit, .map-edit * { cursor: default !important; }
        .map-edit.is-land, .map-edit.is-land * { cursor: pointer !important; }
        .map-edit.is-pick, .map-edit.is-pick * { cursor: crosshair !important; }
      `}</style>

      <PageTitle
        title={say('World map', 'Карта мира')}
        hint={say('“Projects around the world” on the home page. The preview below is what the site shows; changes reach it after “Save”.', 'Карта «Проекты по всему миру» на главной. Ниже то же, что увидят на сайте; изменения попадут туда после «Сохранить».')}
        action={<>
          <PreviewSwitches lang={lang} onLang={setLang} theme={theme} onTheme={setTheme} />
          {dirty && <Button look="pill" onClick={() => { if (saved) setDraft(saved); setPick(null) }}>{say('Undo changes', 'Отменить')}</Button>}
          <Button onClick={save} disabled={!dirty || saving}>{saving ? say('Saving…', 'Сохраняю…') : dirty ? say('Save', 'Сохранить') : say('Saved', 'Сохранено')}</Button>
        </>}
      />

      {/* Preview: the homepage section itself */}
      <div className="overflow-hidden rounded-adm-lg bg-adm-panel">
        <div className="flex min-h-[52px] items-center justify-between gap-3 px-4 py-1.5 sm:px-5">
          <p className={cx('text-[13px] leading-snug', pick ? 'text-adm-red-ink' : 'text-adm-dim')}>
            {pick
              ? <>{pickHint} · <span className="text-adm-dim">{say('Esc to cancel', 'Esc: отмена')}</span></>
              : say('Click a country on the map to add it. Point at a city to see its label, as on the site.', 'Нажмите на страну на карте, чтобы добавить её. Наведите на точку города: появится подпись, как на сайте.')}
          </p>
          {pick && <Button look="calm" onClick={() => setPick(null)}>{say('Cancel', 'Отмена')}</Button>}
        </div>
        {/* The line under the section parts it from the next one on the
            site; here the card's own edge does that. */}
        <SitePreview ref={mapRef} theme={theme} className="[&>section]:border-b-0">
          {saved === null ? (
            <div className="h-[420px] motion-safe:animate-pulse" />
          ) : (
            // The section is the site's, and draws with the site's motion.
            <MotionProvider>
              <WorldMapSection
                countries={preview}
                heading={copy[lang].heading}
                interaction={{
                  className:      `map-edit ${pick ? 'is-pick' : hoverCode ? 'is-land' : ''}`,
                  onClick:        onMapClick,
                  onPointerMove:  onMapMove,
                  onPointerLeave: onMapLeave,
                  overlay: (
                    <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
                      {/* The country under the pointer, in the admin's colour: what a click adds. */}
                      {hoverCode && !has(hoverCode) && (
                        <svg viewBox={`0 0 ${MAP_COLS} ${MAP_ROWS}`} className="absolute inset-0 w-full h-full overflow-visible">
                          <path
                            d={countryDotsPath(hoverCode)}
                            fill="none" stroke={tone('red')} strokeOpacity={0.7} strokeWidth={0.5} strokeLinecap="round"
                          />
                        </svg>
                      )}
                      <div ref={tipRef} className="absolute" style={{ left: '-999%', top: 0 }}>
                        {(pick || hoverCountry) && (
                          <div className="ml-4 mt-4 whitespace-nowrap rounded-[10px] bg-adm-pill px-2.5 py-1.5 text-[12px] leading-none text-adm-ink shadow-adm-lg">
                            {pick ? (
                              <span ref={tipTextRef} className="font-mono" />
                            ) : hoverCountry && (
                              <>
                                {hoverCountry[own]}
                                <span className="text-adm-dim"> · {has(hoverCountry.code) ? say('on the map', 'уже на карте') : say('click to add', 'нажмите, чтобы добавить')}</span>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ),
                }}
              />
            </MotionProvider>
          )}
        </SitePreview>
      </div>

      <div className="mt-2 grid items-start gap-2 xl:grid-cols-5">
        {/* Add */}
        <Panel className="xl:sticky xl:top-[76px] xl:col-span-2">
          <PanelHead className="mb-4" title={say('Add', 'Добавить')} hint={say('A country or a city from the list. A city brings its country with it.', 'Страну или город из списка. Город добавляет и свою страну.')} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={say('For example: Kazakhstan, Dubai, Seoul', 'Например: Казахстан, Dubai, Сеул')}
            className={FIELD}
            aria-label={say('Find a country or a city', 'Найти страну или город')}
          />
          {query.trim() && (
            <div className="mt-4 space-y-4">
              {results.countries.length === 0 && results.cities.length === 0 && (
                <p className="text-[13px] leading-relaxed text-adm-dim">
                  {say('Nothing found. A city that is not in the list can be put on the map by hand: “Point on the map” in the country’s card.', 'Ничего не нашлось. Город, которого нет в списке, можно поставить на карте: кнопка «Точка на карте» в карточке страны.')}
                </p>
              )}
              {results.countries.length > 0 && (
                <ResultGroup title={say('Countries', 'Страны')}>
                  {results.countries.map((c) => (
                    <ResultRow
                      key={c.code}
                      title={c[own]}
                      meta={`${own === 'ru' ? c.en : c.ru} · ${c.code}`}
                      done={has(c.code)}
                      onAdd={() => { addCountry(c.code); setQuery('') }}
                    />
                  ))}
                </ResultGroup>
              )}
              {results.cities.length > 0 && (
                <ResultGroup title={say('Cities', 'Города')}>
                  {results.cities.map((city) => (
                    <ResultRow
                      key={city.id}
                      title={named(city)}
                      meta={`${own === 'ru' ? city.nameEn : city.nameRu} · ${countryByCode(city.country)?.[own] ?? city.country}`}
                      done={cityIds.has(city.id)}
                      onAdd={() => { addPresetCity(city); setQuery('') }}
                    />
                  ))}
                </ResultGroup>
              )}
            </div>
          )}
        </Panel>

        {/* The list */}
        <Panel className="xl:col-span-3">
          <PanelHead
            className="mb-4"
            title={say('On the map', 'На карте')}
            hint={say('The order here is the order of the list under the map. A country without cities blinks by itself.', 'Порядок здесь такой же, как в списке под картой. Страна без городов мигает на карте сама.')}
            action={<span className="text-[13px] tabular-nums text-adm-dim">
              {draft.countries.length} {word(own, draft.countries.length, ['country', 'countries'], ['страна', 'страны', 'стран'])}
              {' · '}
              {cityIds.size} {word(own, cityIds.size, ['city', 'cities'], ['город', 'города', 'городов'])}
            </span>}
          />

          {saved === null ? (
            <div className="space-y-[3px]">{[0, 1, 2].map((i) => <Blank key={i} className="h-28 !bg-adm-card" />)}</div>
          ) : draft.countries.length === 0 ? (
            <div className={cx(TILE, 'px-6 py-14 text-center')}>
              <p className="text-[16px] text-adm-ink">{say('The map is empty', 'На карте пока ничего нет')}</p>
              <p className="mt-1 text-[13px] text-adm-dim">{say('Click a country on the map or find it in the list. While it is empty, the site does not show the section.', 'Нажмите на страну на карте или найдите её в списке. Пока пусто, секции на сайте не видно.')}</p>
            </div>
          ) : (
            <ul className="space-y-[3px]">
              {draft.countries.map((c, i) => (
                <CountryCard
                  key={c.code}
                  country={c}
                  name={named(c)}
                  index={i}
                  last={i === draft.countries.length - 1}
                  selected={selected === c.code}
                  picking={pick?.code === c.code ? pick : null}
                  focusCity={focusCity}
                  takenIds={cityIds}
                  onSelect={() => setSelected(c.code)}
                  onMove={(by) => moveCountry(i, by)}
                  onRemove={() => removeCountry(c)}
                  onEdit={(patch) => editCountry(c.code, (x) => ({ ...x, ...patch }))}
                  onEditCity={(id, patch) => editCity(c.code, id, patch)}
                  onRemoveCity={(id) => removeCity(c.code, id)}
                  onAddPreset={addPresetCity}
                  onPick={startPick}
                  onFocused={() => setFocusCity(null)}
                />
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  )
}

/* ── Pieces ──────────────────────────────────────────────────────────────── */

function ResultGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-[12px] text-adm-dim">{title}</p>
      <ul className="space-y-[3px]">{children}</ul>
    </div>
  )
}

function ResultRow({ title, meta, done, onAdd }: { title: string; meta: string; done: boolean; onAdd: () => void }) {
  const say = useSay()
  return (
    <li>
      <button
        type="button"
        onClick={onAdd}
        disabled={done}
        className={cx(TILE, 'flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-[background-color,transform] duration-150 ease-out hover:bg-adm-pill active:scale-[0.99] disabled:pointer-events-none')}
      >
        <span className="min-w-0">
          <span className="block truncate text-[14px] text-adm-ink">{title}</span>
          <span className="block truncate text-[12px] text-adm-dim">{meta}</span>
        </span>
        <span className={cx('shrink-0 text-[13px]', done ? 'text-adm-dim' : 'text-adm-red-ink')}>{done ? say('on the map', 'уже на карте') : say('Add', 'Добавить')}</span>
      </button>
    </li>
  )
}

function CountryCard({
  country: c, name, index, last, selected, picking, focusCity, takenIds,
  onSelect, onMove, onRemove, onEdit, onEditCity, onRemoveCity, onAddPreset, onPick, onFocused,
}: {
  country:      MapCountry
  name:         string
  index:        number
  last:         boolean
  selected:     boolean
  picking:      Pick
  focusCity:    string | null
  takenIds:     Set<string>
  onSelect:     () => void
  onMove:       (by: -1 | 1) => void
  onRemove:     () => void
  onEdit:       (patch: Partial<MapCountry>) => void
  onEditCity:   (id: string, patch: Partial<MapCity>) => void
  onRemoveCity: (id: string) => void
  onAddPreset:  (city: PresetCity) => void
  onPick:       (pick: Pick) => void
  onFocused:    () => void
}) {
  const { lang, say } = useAdminLang()
  const presets = PRESET_CITIES.filter((p) => p.country === c.code && !takenIds.has(p.id))
  const noDots  = DOT_COUNT(c.code) === 0
  const wrong   = (v: { nameRu: string; nameEn: string }) => cx(FIELD, !(v.nameRu || v.nameEn) && '!border-adm-red')
  const inRu    = say('Name in Russian', 'Название по-русски')
  const inEn    = say('Name in English', 'Название по-английски')

  return (
    <li
      id={`map-country-${c.code}`}
      onFocusCapture={onSelect}
      className={cx(TILE, 'scroll-mt-24 p-4 transition-colors duration-150', selected && 'bg-adm-pill shadow-adm')}
    >
      <div className="flex items-center gap-1">
        <span className="w-7 shrink-0 text-[12px] tabular-nums text-adm-dim">{index + 1}</span>
        <p className="min-w-0 flex-1 truncate text-[16px] text-adm-ink">{name || '…'} <span className="text-[13px] text-adm-dim">{c.code}</span></p>
        <IconButton icon="arrow-up" label={say('Earlier', 'Выше')} onClick={() => onMove(-1)} disabled={index === 0} />
        <IconButton icon="arrow-down" label={say('Later', 'Ниже')} onClick={() => onMove(1)} disabled={last} />
        <IconButton icon="trash" label={say('Take the country off the map', 'Убрать страну')} onClick={onRemove} />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Labelled label={inRu}><input value={c.nameRu} onChange={(e) => onEdit({ nameRu: e.target.value })} maxLength={60} className={wrong(c)} /></Labelled>
        <Labelled label={inEn}><input value={c.nameEn} onChange={(e) => onEdit({ nameEn: e.target.value })} maxLength={60} className={wrong(c)} /></Labelled>
      </div>

      {noDots && (
        <p className="mt-2 text-[12px] text-adm-dim">{say('The country is smaller than a dot of the map: only its mark is seen.', 'Страна меньше одной точки карты: на карте она видна только меткой.')}</p>
      )}

      {c.cities.length > 0 ? (
        <ul className="mt-4 space-y-2">
          {c.cities.map((city) => {
            const moving = picking?.kind === 'move-city' && picking.id === city.id
            return (
              <li key={city.id} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2">
                <input
                  value={city.nameRu}
                  onChange={(e) => onEditCity(city.id, { nameRu: e.target.value })}
                  placeholder={say('City in Russian', 'Город по-русски')}
                  aria-label={say('City in Russian', 'Город по-русски')}
                  maxLength={60}
                  autoFocus={focusCity === city.id}
                  onFocus={focusCity === city.id ? onFocused : undefined}
                  className={wrong(city)}
                />
                <input
                  value={city.nameEn}
                  onChange={(e) => onEditCity(city.id, { nameEn: e.target.value })}
                  placeholder={say('City in English', 'Город по-английски')}
                  aria-label={say('City in English', 'Город по-английски')}
                  maxLength={60}
                  className={wrong(city)}
                />
                <div className="flex items-center">
                  <span className="hidden w-[92px] pr-1 text-right text-[12px] tabular-nums text-adm-dim sm:block">{fmt(city.lat)}, {fmt(city.lng)}</span>
                  <IconButton
                    icon="map-pin"
                    label={say('Move on the map', 'Переставить на карте')}
                    aria-pressed={moving}
                    onClick={() => onPick(moving ? null : { kind: 'move-city', code: c.code, id: city.id })}
                    className={cx('!w-9', moving && '!text-adm-red-ink')}
                  />
                  <IconButton icon="trash" label={say('Remove the city', 'Убрать город')} onClick={() => onRemoveCity(city.id)} className="!w-9" />
                </div>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="mt-3 text-[12px] text-adm-dim">
          {say('No cities: the country’s mark blinks', 'Городов нет: мигает метка страны')} ({fmt(c.lat)}, {fmt(c.lng)}).{' '}
          <button
            type="button"
            onClick={() => onPick({ kind: 'move-country', code: c.code })}
            className={cx('underline underline-offset-2 transition-colors duration-150 hover:text-adm-ink', picking?.kind === 'move-country' && 'text-adm-red-ink')}
          >
            {say('Move the mark', 'Переставить метку')}
          </button>
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {presets.length > 0 && (
          <SelectField
            value=""
            onChange={(e) => {
              const city = presets.find((p) => p.id === e.target.value)
              if (city) onAddPreset(city)
            }}
            className="w-full sm:w-56"
            aria-label={say('Add a city from the list', 'Добавить город из списка')}
          >
            <option value="">{say('A city from the list', 'Город из списка')}</option>
            {presets.map((p) => <option key={p.id} value={p.id}>{lang === 'ru' ? p.nameRu : p.nameEn}</option>)}
          </SelectField>
        )}
        <Button look="calm" aria-pressed={picking?.kind === 'new-city'} onClick={() => onPick(picking?.kind === 'new-city' ? null : { kind: 'new-city', code: c.code })} className={cx(picking?.kind === 'new-city' && '!text-adm-red-ink')}>
          {say('Point on the map', 'Точка на карте')}
        </Button>
      </div>
    </li>
  )
}
