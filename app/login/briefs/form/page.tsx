'use client'

import { useAdminLang, useSay, useSpeak } from '@/components/admin/lang'
import { AREA, Blank, Button, FIELD, IconButton, PAGE, PageTitle, Panel, PanelHead, TILE, cx, segment } from '@/components/admin/ui'
import type { Two } from '@/lib/admin/lang'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import toast from 'react-hot-toast'
import { STYLE_ART } from '@/components/brief/styleArt'
import {
  BRIEF_LIMITS, TEXT_KEYS, isOptionalText, newOptionId, otherLang,
  type BriefContent, type BriefLang, type Loc,
} from '@/lib/briefTexts'

/**
 * The brief form's questions and answer options, edited in one language at a
 * time. Under every field is the same text in the other language, marked
 * when it is missing or older than the edit above it; "Translate" fills those
 * in from the language being edited. Nothing reaches the site until "Save".
 */

const LANG_NAME: Record<BriefLang, string> = { ru: 'RU', en: 'EN' }

type ListKey = 'services' | 'styles' | 'palettes' | 'timelines' | 'budgets'

/* ── Every translatable text of the content, under one id ───────────────── */

interface Slot { id: string; loc: Loc; optional: boolean }

function slots(c: BriefContent): Slot[] {
  const out: Slot[] = TEXT_KEYS.map((key) => ({ id: `t:${key}`, loc: c.texts[key], optional: isOptionalText(key) }))
  for (const s of c.services)  out.push({ id: `services:${s.id}:label`, loc: s.label, optional: false })
  for (const s of c.styles) {
    out.push({ id: `styles:${s.id}:label`, loc: s.label, optional: false })
    out.push({ id: `styles:${s.id}:desc`,  loc: s.desc,  optional: true })
  }
  for (const p of c.palettes) {
    out.push({ id: `palettes:${p.id}:label`, loc: p.label, optional: false })
    out.push({ id: `palettes:${p.id}:desc`,  loc: p.desc,  optional: true })
  }
  for (const t of c.timelines) out.push({ id: `timelines:${t.id}:label`, loc: t.label, optional: false })
  for (const b of c.budgets)   out.push({ id: `budgets:${b.id}:label`,   loc: b.label, optional: false })
  return out
}

/** The content with one slot's text in one language replaced. */
function withSlot(c: BriefContent, slotId: string, lang: BriefLang, text: string): BriefContent {
  const [kind, a, field] = slotId.split(':')
  if (kind === 't') {
    const current = c.texts[a]
    return current ? { ...c, texts: { ...c.texts, [a]: { ...current, [lang]: text } } } : c
  }
  const list = kind as ListKey
  return {
    ...c,
    [list]: (c[list] as unknown as Array<{ id: string } & Record<string, unknown>>).map((item) =>
      item.id === a ? { ...item, [field]: { ...(item[field] as Loc), [lang]: text } } : item),
  }
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const chunk = <T,>(arr: T[], n: number) => Array.from({ length: Math.ceil(arr.length / n) }, (_, i) => arr.slice(i * n, i * n + n))

/* ── Page ───────────────────────────────────────────────────────────────── */

export default function BriefFormEditorPage() {
  const say = useSay()
  const speak = useSpeak()
  const [saved,  setSaved]  = useState<BriefContent | null>(null)
  const [draft,  setDraft]  = useState<BriefContent | null>(null)
  const [lang,   setLang]   = useState<BriefLang>(useAdminLang().lang)
  const [saving, setSaving] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)

  const to    = otherLang(lang)
  const dirty = saved !== null && draft !== null && !same(saved, draft)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/brief-content', { cache: 'no-store' })
      if (!res.ok) throw new Error()
      const data = await res.json() as { content: BriefContent }
      setSaved(data.content)
      setDraft(data.content)
    } catch {
      toast.error(speak('Could not load the brief form', 'Не удалось загрузить форму брифа'))
    }
    // The language of the panel changes the words, not what is loaded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speak])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  // The saved texts, to tell a text edited since then from one that wasn't.
  const savedSlots = useMemo(() => new Map(saved ? slots(saved).map((s) => [s.id, s.loc]) : []), [saved])

  /** Missing in the other language, or edited here since the save while the other stayed as it was. */
  const stale = useCallback((s: Slot): boolean => {
    const src = s.loc[lang].trim()
    if (!src) return false
    if (!s.loc[to].trim()) return true
    const before = savedSlots.get(s.id)
    return !!before && before[lang].trim() !== src && before[to].trim() === s.loc[to].trim()
  }, [lang, to, savedSlots])

  const all      = useMemo(() => (draft ? slots(draft) : []), [draft])
  const pending  = useMemo(() => all.filter(stale), [all, stale])
  const missing  = (l: BriefLang) => all.filter((s) => !s.optional && !s.loc[l].trim()).length
  const braces   = all.filter((s) => /[{}]/.test(s.loc.ru + s.loc.en)).length

  /* ── Editing ── */

  const setText = (slotId: string, value: string) => setDraft((d) => (d ? withSlot(d, slotId, lang, value) : d))

  const update = <K extends ListKey>(list: K, id: string, patch: Partial<BriefContent[K][number]>) =>
    setDraft((d) => d && ({
      ...d,
      [list]: (d[list] as Array<{ id: string }>).map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }))

  const move = (list: ListKey, id: string, by: -1 | 1) =>
    setDraft((d) => {
      if (!d) return d
      const items = [...(d[list] as Array<{ id: string }>)]
      const i = items.findIndex((x) => x.id === id)
      const j = i + by
      if (i < 0 || j < 0 || j >= items.length) return d
      ;[items[i], items[j]] = [items[j], items[i]]
      return { ...d, [list]: items }
    })

  const remove = (list: ListKey, id: string) =>
    setDraft((d) => d && ({ ...d, [list]: (d[list] as Array<{ id: string }>).filter((x) => x.id !== id) }))

  const add = (list: 'services' | 'palettes' | 'timelines' | 'budgets') =>
    setDraft((d) => {
      if (!d) return d
      const prefix = { services: 'service', palettes: 'palette', timelines: 'timeline', budgets: 'budget' }[list]
      const id = newOptionId(prefix, (d[list] as Array<{ id: string }>).map((x) => x.id))
      const empty: Loc = { ru: '', en: '' }
      const item = list === 'palettes'
        ? { id, label: empty, desc: empty, swatches: ['#0A0A0A', '#888888', '#FFFFFF'] }
        : { id, label: empty }
      return { ...d, [list]: [...(d[list] as unknown[]), item] }
    })

  /** Was this option there at the last save? A sent brief may name it then, so it is hidden, not deleted. */
  const wasSaved = (list: ListKey, id: string) => !!saved && (saved[list] as Array<{ id: string }>).some((x) => x.id === id)

  /* ── Translating ── */

  const translate = async (everything: boolean) => {
    if (!draft || progress) return
    const list = (everything ? all.filter((s) => s.loc[lang].trim()) : pending)
      .map((s) => ({ id: s.id, text: s.loc[lang].trim() }))
    if (list.length === 0) return
    setProgress({ done: 0, total: list.length })

    // In batches, side by side: one long request would make the page wait
    // for the slowest text.
    const results = await Promise.allSettled(chunk(list, 30).map(async (items) => {
      const res  = await fetch('/api/brief-content/translate', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ from: lang, to, items }),
      })
      const data = await res.json().catch(() => null) as { items?: Array<{ id: string; text: string }>; error?: string } | null
      if (!res.ok || !data?.items) throw new Error(data?.error || say(`Error ${res.status}`, `Ошибка ${res.status}`))
      setDraft((d) => (d ? data.items!.reduce((acc, it) => withSlot(acc, it.id, to, it.text), d) : d))
      setProgress((p) => p && { ...p, done: p.done + items.length })
    }))
    setProgress(null)

    const failed = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected')
    if (failed.length === 0) toast.success(say(`Translated to ${LANG_NAME[to]}: ${list.length}. Read them and save.`, `Переведено на ${LANG_NAME[to]}: ${list.length}. Проверьте и сохраните.`))
    else toast.error(failed[0].reason instanceof Error ? failed[0].reason.message : say('Could not translate', 'Не удалось перевести'))
  }

  /* ── Saving ── */

  const save = async () => {
    if (!draft) return
    const gaps = { ru: missing('ru'), en: missing('en') }
    if (gaps.ru || gaps.en) {
      const where = (['ru', 'en'] as const).filter((l) => gaps[l]).map((l) => `${LANG_NAME[l]}: ${gaps[l]}`).join(', ')
      toast.error(say(`Empty texts (${where}). Fill them in or press “Translate”.`, `Не заполнено (${where}). Заполните или нажмите «Перевести».`))
      return
    }
    if (braces) {
      toast.error(say('Curly brackets { } cannot be used in the texts: remove them', 'Фигурные скобки { } в текстах нельзя: уберите их'))
      return
    }
    setSaving(true)
    try {
      const res  = await fetch('/api/brief-content', {
        method:  'PUT',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(draft),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error ? `${data.error}${data.path ? ` (${data.path})` : ''}` : say('Could not save', 'Не удалось сохранить'))
      setSaved(data as BriefContent)
      setDraft(data as BriefContent)
      toast.success(say('Saved: the brief form on the site is updated', 'Сохранено: форма брифа на сайте обновилась'))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : say('Could not save', 'Не удалось сохранить'))
    } finally {
      setSaving(false)
    }
  }

  if (!draft) return <div className={PAGE} role="status" aria-label={say('Loading', 'Загрузка')}><Blank className="h-16" /><Blank className="mt-2 h-96" /></div>

  /* ── Pieces bound to this draft ── */

  const field = (key: string, label: Two, opts: { multiline?: boolean } = {}) => {
    const slot = all.find((s) => s.id === `t:${key}`)
    if (!slot) return null
    return (
      <TextField
        key={key} id={`t-${key}`} label={say(...label)} slot={slot} lang={lang} stale={stale(slot)}
        multiline={opts.multiline} max={BRIEF_LIMITS.text}
        onChange={(v) => setText(slot.id, v)}
      />
    )
  }
  const slotOf = (id: string) => all.find((s) => s.id === id)!

  return (
    <div className={PAGE}>
      <PageTitle
        back={{ href: '/login/briefs', name: say('Briefs', 'Брифы') }}
        title={say('Brief form', 'Форма брифа')}
        hint={say('The questions and answers of the brief on the site. Edit one language, “Translate” fills in the other. It reaches the site after “Save”.', 'Вопросы и варианты ответов в брифе на сайте. Правите на одном языке, «Перевести» заполнит второй. На сайт попадёт после «Сохранить».')}
      />

      {/* The controls stay in reach while the form scrolls, under the panel's top bar. */}
      <div className="sticky top-[68px] z-10 mb-2 rounded-adm-lg bg-adm-card p-2 shadow-adm">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1 rounded-adm bg-adm-ink/[0.06] p-[3px]" role="group" aria-label={say('Language being edited', 'Язык правки')}>
            {(['ru', 'en'] as const).map((l) => (
              <button key={l} type="button" onClick={() => setLang(l)} aria-pressed={lang === l} className={segment(lang === l, '!h-10 !px-3.5')}>{LANG_NAME[l]}</button>
            ))}
          </div>
          <Button
            look="calm" onClick={() => translate(false)} disabled={!!progress || pending.length === 0}
            title={pending.length ? say('The texts that are empty or changed', 'Пустые и изменённые тексты') : say('Everything is translated', 'Всё переведено')}
          >
            {progress
              ? say(`Translating… ${progress.done}/${progress.total}`, `Перевожу… ${progress.done}/${progress.total}`)
              : pending.length
                ? say(`Translate to ${LANG_NAME[to]} · ${pending.length}`, `Перевести на ${LANG_NAME[to]} · ${pending.length}`)
                : say(`${LANG_NAME[to]}: all translated`, `${LANG_NAME[to]}: всё переведено`)}
          </Button>
          <Button look="quiet" onClick={() => translate(true)} disabled={!!progress} title={say(`Translate every text to ${LANG_NAME[to]} again`, `Перевести все тексты на ${LANG_NAME[to]} заново`)}>
            {say('All again', 'Всё заново')}
          </Button>
          <span className="ml-auto flex gap-2">
            {dirty && <Button look="quiet" onClick={() => { if (saved) setDraft(saved) }}>{say('Undo changes', 'Отменить')}</Button>}
            <Button onClick={save} disabled={!dirty || saving || !!progress}>{saving ? say('Saving…', 'Сохраняю…') : dirty ? say('Save', 'Сохранить') : say('Saved', 'Сохранено')}</Button>
          </span>
        </div>
        {(missing(to) > 0 || missing(lang) > 0) && (
          <p className="px-2 pb-1 pt-2 text-[12px] text-adm-yellow-ink">
            {missing(lang) > 0 && say(`Empty in ${LANG_NAME[lang]}: ${missing(lang)}. `, `Не заполнено в ${LANG_NAME[lang]}: ${missing(lang)}. `)}
            {missing(to) > 0 && say(`Not translated to ${LANG_NAME[to]}: ${missing(to)}.`, `Нет перевода на ${LANG_NAME[to]}: ${missing(to)}.`)}
          </p>
        )}
      </div>

      <Section title={say('The brief’s page', 'Страница брифа')}>
        {field('label', ['Line above the heading', 'Надпись над заголовком'])}
        {field('heading', ['Heading', 'Заголовок'])}
        {field('sub', ['Subheading', 'Подзаголовок'], { multiline: true })}
      </Section>

      <Section title={say('Steps', 'Шаги')} note={say('The name is shown in the row of steps above the form; the heading and the explanation stand above the step’s questions.', 'Название шага видно в полосе шагов над формой; заголовок и пояснение: над вопросами шага.')}>
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className={cx(TILE, 'space-y-4 p-4')}>
            <p className="text-[12px] text-adm-dim">{say('Step', 'Шаг')} {n}</p>
            {field(`steps.${n - 1}`, ['Name of the step', 'Название шага'])}
            {field(`step${n}.heading`, ['Heading', 'Заголовок'])}
            {field(`step${n}.sub`, ['Explanation', 'Пояснение'], { multiline: true })}
          </div>
        ))}
      </Section>

      <Section title={say('Step 1 · Contacts', 'Шаг 1 · Контакты')}>
        {field('fields.name', ['Name: question', 'Имя: вопрос'])}
        {field('fields.namePlaceholder', ['Name: hint in the field', 'Имя: подсказка в поле'])}
        {field('fields.phone', ['Phone: question', 'Телефон: вопрос'])}
        {field('fields.email', ['Email: question', 'Email: вопрос'])}
        {field('fields.emailPlaceholder', ['Email: hint in the field', 'Email: подсказка в поле'])}
        {field('fields.company', ['Company: question', 'Компания: вопрос'])}
        {field('fields.companyPlaceholder', ['Company: hint in the field', 'Компания: подсказка в поле'])}
        {field('fields.website', ['Website: question', 'Сайт: вопрос'])}
        {field('fields.websitePlaceholder', ['Website: hint in the field', 'Сайт: подсказка в поле'])}
      </Section>

      <Section title={say('Step 2 · Project', 'Шаг 2 · Проект')}>
        {field('fields.services', ['Services: question', 'Услуги: вопрос'])}
        {field('fields.servicesHint', ['Services: explanation under the question', 'Услуги: пояснение под вопросом'])}
        <OptionList
          title={say('Services to choose from', 'Варианты услуг')} addLabel={say('Add a service', 'Добавить услугу')}
          onAdd={() => add('services')} canAdd={draft.services.length < BRIEF_LIMITS.services}
        >
          {draft.services.map((s, i) => (
            <OptionRow
              key={s.id} hidden={s.hidden}
              first={i === 0} last={i === draft.services.length - 1}
              onUp={() => move('services', s.id, -1)} onDown={() => move('services', s.id, 1)}
              onToggle={wasSaved('services', s.id) ? () => update('services', s.id, { hidden: !s.hidden }) : undefined}
              onRemove={wasSaved('services', s.id) ? undefined : () => remove('services', s.id)}
            >
              <TextField
                id={`svc-${s.id}`} label="" slot={slotOf(`services:${s.id}:label`)} lang={lang}
                stale={stale(slotOf(`services:${s.id}:label`))} max={BRIEF_LIMITS.optionLabel}
                onChange={(v) => setText(`services:${s.id}:label`, v)}
              />
            </OptionRow>
          ))}
        </OptionList>
        {field('fields.description', ['Project description: question', 'Описание проекта: вопрос'])}
        {field('fields.descriptionPlaceholder', ['Project description: hint in the field', 'Описание проекта: подсказка в поле'], { multiline: true })}
        {field('fields.goals', ['Goals: question', 'Цели: вопрос'])}
        {field('fields.goalsPlaceholder', ['Goals: hint in the field', 'Цели: подсказка в поле'], { multiline: true })}
        {field('fields.audience', ['Audience: question', 'Аудитория: вопрос'])}
        {field('fields.audiencePlaceholder', ['Audience: hint in the field', 'Аудитория: подсказка в поле'], { multiline: true })}
        {field('fields.competitors', ['Competitors: question', 'Конкуренты: вопрос'])}
        {field('fields.competitorsPlaceholder', ['Competitors: hint in the field', 'Конкуренты: подсказка в поле'], { multiline: true })}
      </Section>

      <Section title={say('Step 3 · Style', 'Шаг 3 · Стиль')}>
        {field('fields.styles', ['Style: question', 'Стилистика: вопрос'])}
        {field('fields.stylesHint', ['Style: explanation under the question', 'Стилистика: пояснение под вопросом'])}
        <OptionList title={say('Styles to choose from', 'Варианты стилистики')} note={say('Every style has its own drawing, so new ones cannot be added: rename them or hide them.', 'У каждого стиля свой рисунок, поэтому новых не добавить: можно переименовать или скрыть.')}>
          {draft.styles.map((s) => (
            <OptionRow
              key={s.id} hidden={s.hidden}
              lead={<span className="block h-11 w-11 shrink-0 rounded-adm-sm bg-adm-ink/[0.06] p-2 text-adm-ink">{STYLE_ART[s.id]}</span>}
              onToggle={() => update('styles', s.id, { hidden: !s.hidden })}
            >
              <TextField
                id={`sty-${s.id}`} label={say('Name', 'Название')} slot={slotOf(`styles:${s.id}:label`)} lang={lang}
                stale={stale(slotOf(`styles:${s.id}:label`))} max={BRIEF_LIMITS.optionLabel}
                onChange={(v) => setText(`styles:${s.id}:label`, v)}
              />
              <TextField
                id={`sty-${s.id}-d`} label={say('Description', 'Описание')} slot={slotOf(`styles:${s.id}:desc`)} lang={lang}
                stale={stale(slotOf(`styles:${s.id}:desc`))} max={BRIEF_LIMITS.optionDesc}
                onChange={(v) => setText(`styles:${s.id}:desc`, v)}
              />
            </OptionRow>
          ))}
        </OptionList>
        {field('fields.colors', ['Colours: question', 'Цвета: вопрос'])}
        {field('fields.colorsHint', ['Colours: explanation under the question', 'Цвета: пояснение под вопросом'])}
        <OptionList
          title={say('Palettes', 'Палитры')} addLabel={say('Add a palette', 'Добавить палитру')}
          onAdd={() => add('palettes')} canAdd={draft.palettes.length < BRIEF_LIMITS.palettes}
        >
          {draft.palettes.map((p, i) => (
            <OptionRow
              key={p.id} hidden={p.hidden}
              first={i === 0} last={i === draft.palettes.length - 1}
              onUp={() => move('palettes', p.id, -1)} onDown={() => move('palettes', p.id, 1)}
              onToggle={wasSaved('palettes', p.id) ? () => update('palettes', p.id, { hidden: !p.hidden }) : undefined}
              onRemove={wasSaved('palettes', p.id) ? undefined : () => remove('palettes', p.id)}
            >
              <Swatches
                colors={p.swatches}
                onChange={(swatches) => update('palettes', p.id, { swatches })}
              />
              <TextField
                id={`pal-${p.id}`} label={say('Name', 'Название')} slot={slotOf(`palettes:${p.id}:label`)} lang={lang}
                stale={stale(slotOf(`palettes:${p.id}:label`))} max={BRIEF_LIMITS.optionLabel}
                onChange={(v) => setText(`palettes:${p.id}:label`, v)}
              />
              <TextField
                id={`pal-${p.id}-d`} label={say('Description', 'Описание')} slot={slotOf(`palettes:${p.id}:desc`)} lang={lang}
                stale={stale(slotOf(`palettes:${p.id}:desc`))} max={BRIEF_LIMITS.optionDesc}
                onChange={(v) => setText(`palettes:${p.id}:desc`, v)}
              />
            </OptionRow>
          ))}
        </OptionList>
        {field('fields.refLinks', ['Reference links: question', 'Ссылки-референсы: вопрос'])}
        {field('fields.refLinksPlaceholder', ['Reference links: hint in the field', 'Ссылки-референсы: подсказка в поле'], { multiline: true })}
      </Section>

      <Section title={say('Step 4 · Timeline and budget', 'Шаг 4 · Сроки и бюджет')}>
        {field('fields.timeline', ['Timeline: question', 'Сроки: вопрос'])}
        <OptionList
          title={say('Timelines to choose from', 'Варианты сроков')} addLabel={say('Add a timeline', 'Добавить срок')}
          onAdd={() => add('timelines')} canAdd={draft.timelines.length < BRIEF_LIMITS.choices}
        >
          {draft.timelines.map((t, i) => (
            <OptionRow
              key={t.id} first={i === 0} last={i === draft.timelines.length - 1}
              onUp={() => move('timelines', t.id, -1)} onDown={() => move('timelines', t.id, 1)}
              onRemove={draft.timelines.length > 1 ? () => remove('timelines', t.id) : undefined}
            >
              <TextField
                id={`tl-${t.id}`} label="" slot={slotOf(`timelines:${t.id}:label`)} lang={lang}
                stale={stale(slotOf(`timelines:${t.id}:label`))} max={BRIEF_LIMITS.timelineLabel}
                onChange={(v) => setText(`timelines:${t.id}:label`, v)}
              />
            </OptionRow>
          ))}
        </OptionList>
        {field('fields.budget', ['Budget: question', 'Бюджет: вопрос'])}
        <OptionList
          title={say('Budgets to choose from', 'Варианты бюджета')} addLabel={say('Add a budget', 'Добавить бюджет')}
          onAdd={() => add('budgets')} canAdd={draft.budgets.length < BRIEF_LIMITS.choices}
        >
          {draft.budgets.map((b, i) => (
            <OptionRow
              key={b.id} first={i === 0} last={i === draft.budgets.length - 1}
              onUp={() => move('budgets', b.id, -1)} onDown={() => move('budgets', b.id, 1)}
              onRemove={draft.budgets.length > 1 ? () => remove('budgets', b.id) : undefined}
            >
              <TextField
                id={`bd-${b.id}`} label="" slot={slotOf(`budgets:${b.id}:label`)} lang={lang}
                stale={stale(slotOf(`budgets:${b.id}:label`))} max={BRIEF_LIMITS.budgetLabel}
                onChange={(v) => setText(`budgets:${b.id}:label`, v)}
              />
            </OptionRow>
          ))}
        </OptionList>
        {field('fields.source', ['Where they heard of us: question', 'Откуда узнали: вопрос'])}
        {field('fields.sourcePlaceholder', ['Where they heard of us: hint in the field', 'Откуда узнали: подсказка в поле'])}
        {field('fields.notes', ['Anything else: question', 'Дополнительно: вопрос'])}
        {field('fields.notesPlaceholder', ['Anything else: hint in the field', 'Дополнительно: подсказка в поле'], { multiline: true })}
      </Section>

      <Section title={say('After sending', 'После отправки')}>
        {field('success.label', ['Line above the heading', 'Надпись над заголовком'])}
        {field('success.heading', ['Heading', 'Заголовок'])}
        {field('success.body', ['Text', 'Текст'], { multiline: true })}
        {field('success.cta', ['Button', 'Кнопка'])}
      </Section>
    </div>
  )
}

/* ── Pieces ─────────────────────────────────────────────────────────────── */

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <Panel className="mb-2">
      <PanelHead className="mb-5" title={title} hint={note} />
      <div className="space-y-5">{children}</div>
    </Panel>
  )
}

/**
 * One text in the language being edited, with the other language under it:
 * as it stands, or marked missing / older than this one.
 */
function TextField({ id, label, slot, lang, stale, multiline, max, onChange }: {
  id: string; label: string; slot: Slot; lang: BriefLang; stale: boolean
  multiline?: boolean; max: number; onChange: (value: string) => void
}) {
  const say = useSay()
  const to = otherLang(lang)
  const value = slot.loc[lang]
  const other = slot.loc[to].trim()
  const empty = !slot.optional && !value.trim()
  const Tag = multiline ? 'textarea' : 'input'
  return (
    <div className="min-w-0 flex-1">
      {label && <label htmlFor={id} className="mb-1.5 block text-[13px] font-medium text-adm-soft">{label}{slot.optional && <span className="font-normal text-adm-dim"> · {say('may be empty', 'можно пусто')}</span>}</label>}
      <Tag
        id={id} value={value} maxLength={max}
        onChange={(e: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) => onChange(e.target.value)}
        rows={multiline ? 2 : undefined}
        aria-label={label || undefined}
        className={cx(multiline ? AREA : FIELD, empty && '!border-adm-yellow')}
      />
      <p className="mt-1.5 truncate text-[12px] leading-snug">
        <span className="mr-1.5 text-adm-dim">{LANG_NAME[to]}</span>
        {other
          ? <span className={stale ? 'text-adm-yellow-ink' : 'text-adm-dim'}>{stale && say('out of date · ', 'устарел · ')}{other}</span>
          : slot.optional ? <span className="text-adm-dim">{say('empty', 'пусто')}</span> : <span className="text-adm-yellow-ink">{say('not translated', 'нет перевода')}</span>}
      </p>
    </div>
  )
}

function OptionList({ title, note, addLabel, onAdd, canAdd = true, children }: {
  title: string; note?: string; addLabel?: string; onAdd?: () => void; canAdd?: boolean; children: ReactNode
}) {
  return (
    <div role="group" aria-label={title}>
      <p className="mb-2 text-[13px] font-medium text-adm-soft">{title}</p>
      {note && <p className="-mt-1 mb-2 text-[12px] text-adm-dim">{note}</p>}
      <div className="space-y-[3px]">{children}</div>
      {onAdd && <Button look="calm" onClick={onAdd} disabled={!canAdd} className="mt-2">{addLabel}</Button>}
    </div>
  )
}

function OptionRow({ hidden, lead, first, last, onUp, onDown, onToggle, onRemove, children }: {
  hidden?: boolean; lead?: ReactNode; first?: boolean; last?: boolean
  onUp?: () => void; onDown?: () => void; onToggle?: () => void; onRemove?: () => void
  children: ReactNode
}) {
  const say = useSay()
  return (
    <div className={cx(TILE, 'flex flex-wrap items-start gap-x-3 gap-y-1 p-3')}>
      <div className={cx('flex min-w-0 flex-1 basis-60 items-start gap-3', hidden && 'opacity-50')}>
        {lead}
        <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row">{children}</div>
      </div>
      <div className="ml-auto flex shrink-0 items-center">
        {onUp && <IconButton icon="arrow-up" label={say('Earlier', 'Выше')} onClick={onUp} disabled={first} />}
        {onDown && <IconButton icon="arrow-down" label={say('Later', 'Ниже')} onClick={onDown} disabled={last} />}
        {onToggle && (
          <IconButton
            icon={hidden ? 'eye-slash' : 'eye'} label={hidden ? say('Show', 'Показать') : say('Hide', 'Скрыть')} onClick={onToggle}
            hint={hidden ? say('Put it back into the form', 'Вернуть в форму') : say('Take it out of the form; briefs already sent keep it', 'Убрать из формы; в отправленных брифах останется')}
          />
        )}
        {onRemove && <IconButton icon="trash" label={say('Remove', 'Удалить')} onClick={onRemove} />}
      </div>
    </div>
  )
}

/** A palette's colours: pick, add, remove. */
function Swatches({ colors, onChange }: { colors: string[]; onChange: (colors: string[]) => void }) {
  const say = useSay()
  return (
    <div className="shrink-0" role="group" aria-label={say('Colours', 'Цвета')}>
      <p className="mb-1.5 text-[13px] font-medium text-adm-soft">{say('Colours', 'Цвета')}</p>
      <div className="flex items-center gap-1">
        {colors.map((hex, i) => (
          <input
            key={i} type="color" value={hex} aria-label={say(`Colour ${i + 1}`, `Цвет ${i + 1}`)}
            onChange={(e) => onChange(colors.map((c, j) => (j === i ? e.target.value.toUpperCase() : c)))}
            className="h-11 w-9 cursor-pointer rounded-[10px] border-0 bg-adm-ink/[0.06] p-1"
          />
        ))}
        {colors.length > 1 && <IconButton icon="minus" label={say('Remove the last colour', 'Убрать последний цвет')} onClick={() => onChange(colors.slice(0, -1))} className="!w-9" />}
        {colors.length < BRIEF_LIMITS.swatches && <IconButton icon="plus" label={say('Add a colour', 'Добавить цвет')} onClick={() => onChange([...colors, '#CCCCCC'])} className="!w-9" />}
      </div>
    </div>
  )
}
