'use client'

import { useCallback, useState } from 'react'
import toast from 'react-hot-toast'
import { formatMoney } from '@/lib/finance/money'
import { DEFAULT_ICON, ICON_CHOICES, ICON_GROUPS, iconFor, iconsByText, type IconChoice } from '@/lib/mfc/icons'
import { keywordList } from '@/lib/mfc/keywords'
import { ADMIN_THEMES } from '@/lib/admin/theme'
import { HEX_RE, MFC_CHIP_SLOTS, categoryColor, categoryHex, contrastOnSurface, expandHex } from '@/lib/mfc/palette'
import type { Currency } from '@/lib/finance/types'
import type { MfcCategory } from '@/lib/mfc/types'
import { send, unlockHref } from '../access'
import { useFinanceLang } from '../lang'
import { LeavePrompt, useLeaveGuard } from '../leaveGuard'
import { ScrollStrip } from '../../ScrollStrip'
import { useUndoDelete } from '../useUndoDelete'
import { Sheet } from './Sheet'
import { Button, CategoryIcon, Chip, FIELD, Glyph, Icon, Labelled, MoneyInput, PRESS, unitOf } from './ui'

interface FormProps {
  onClose: () => void
  editing: MfcCategory | null
  categories: MfcCategory[]
  baseCurrency: Currency
  onSaved: () => void
}

export function CategoryForm({ open, ...rest }: FormProps & { open: boolean }) {
  return open ? <Form key={rest.editing?.id ?? 'new'} {...rest} /> : null
}

/** The colour the fewest categories have: eighteen blue ones are no colours at all. */
function rarestSlot(categories: MfcCategory[]): number {
  const used = MFC_CHIP_SLOTS.map((_, slot) => categories.filter((c) => !c.archived && !c.color && c.colorSlot === slot).length)
  return used.indexOf(Math.min(...used))
}

/**
 * Add or edit a category. What it is called and its limit on the left, how it
 * looks on the right; on a phone one under the other, with Save always in
 * sight.
 *
 * A new category picks its icon by itself from the name being typed, and a
 * colour the others do not use, until a tap says otherwise.
 *
 * Deleting is deliberately the harder path: archiving keeps a category's past
 * expenses grouped under a name, while deleting strips the label off spending
 * that still happened. The confirm text says which is which rather than asking
 * "are you sure?" about something the person can't see the consequence of.
 */
function Form({ onClose, editing, categories, baseCurrency, onSaved }: FormProps) {
  const { t, lang, locale } = useFinanceLang()
  const undoToast = useUndoDelete()
  const [start] = useState(() => ({
    name: editing?.name ?? '',
    nameRu: editing?.nameRu ?? '',
    icon: editing?.icon ?? '',
    keywords: keywordList(editing?.keywords).join(', '),
    colorSlot: editing?.colorSlot ?? rarestSlot(categories),
    // '' means "use the slot". Kept separate from the slot rather than replacing
    // it, so clearing a custom colour falls back to the choice underneath it.
    color: editing?.color ?? '',
    limit: editing?.monthlyLimit ? String(editing.monthlyLimit) : '',
  }))
  const [f, setF] = useState(start)
  const [busy, setBusy] = useState(false)
  const set = (part: Partial<typeof start>) => setF((was) => ({ ...was, ...part }))

  const isDirty = useCallback(() => JSON.stringify(f) !== JSON.stringify(start), [f, start])
  const { asking, tryClose, stay } = useLeaveGuard(true, isDirty, onClose)

  // What the name says first, whoever it is chosen by.
  const suited = iconsByText(`${f.nameRu} ${f.name} ${f.keywords}`, 6)
  const icon = f.icon || suited[0]?.emoji || DEFAULT_ICON
  const look = { icon, colorSlot: f.colorSlot, color: HEX_RE.test(f.color.trim()) ? f.color.trim() : '' }
  // A colour input will hand back near-white or near-black without blinking, and
  // one of them is lost in each theme: worth a word, not a veto.
  const faint = look.color !== '' && [ADMIN_THEMES.light.panel, ADMIN_THEMES.dark.panel].some((s) => contrastOnSurface(look.color, s) < 1.4)
  const limit = Number(f.limit) || 0

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!f.name.trim()) return
    setBusy(true)
    try {
      const body = JSON.stringify({
        name: f.name.trim(),
        nameRu: f.nameRu.trim(),
        icon,
        keywords: f.keywords.trim(),
        colorSlot: f.colorSlot,
        // Half-typed hex ("#3b") is dropped rather than rejected: the preview
        // already shows what will be saved.
        color: look.color && expandHex(look.color),
        monthlyLimit: limit,
      })
      const res = await send(
        editing ? `/api/finance/mfc/categories/${editing.id}` : '/api/finance/mfc/categories',
        { method: editing ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body },
      )
      if (res.status === 401) { window.location.href = unlockHref(); return }
      if (!res.ok) throw new Error('save failed')
      toast.success(t('mfc.saved'))
      onSaved()
      onClose()
    } catch {
      toast.error(t('toast.saveFail'))
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!editing || !window.confirm(t('mfc.deleteCatConfirm'))) return
    setBusy(true)
    try {
      const res = await send(`/api/finance/mfc/categories/${editing.id}`, { method: 'DELETE' })
      if (res.status === 401) { window.location.href = unlockHref(); return }
      if (!res.ok) throw new Error('delete failed')
      await undoToast(res, onSaved)
      onSaved()
      onClose()
    } catch {
      toast.error(t('toast.deleteFail'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      wide
      label={editing ? t('mfc.editCategory') : t('mfc.newCategory')}
      unsaved={isDirty()}
      onClose={onClose}
      onDismiss={tryClose}
      onEscape={asking ? stay : tryClose}
      overlay={asking && <LeavePrompt onStay={stay} onLeave={onClose} />}
      // Live preview: the mark exactly as it will be everywhere else.
      head={(
        <div className="flex items-center gap-3.5">
          <CategoryIcon category={look} size={52} />
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-adm-dim">{editing ? t('mfc.editCategory') : t('mfc.newCategory')}</p>
            <p className="mt-0.5 truncate text-[18px] font-medium leading-tight text-adm-ink">
              {(lang === 'ru' ? f.nameRu || f.name : f.name || f.nameRu) || t('mfc.name')}
            </p>
            <p className="mt-0.5 truncate text-[12px] tabular-nums text-adm-dim">
              {limit > 0 ? t('mfc.perMonth', { amount: formatMoney(limit, baseCurrency, { locale }) }) : t('mfc.noLimit')}
            </p>
          </div>
        </div>
      )}
      foot={(
        <div className="flex items-center gap-2">
          {editing && (
            <Button look="danger" onClick={remove} disabled={busy} className="px-3"><Icon name="trash" />{t('common.delete')}</Button>
          )}
          <Button look="quiet" onClick={onClose} disabled={busy} className="ml-auto max-sm:hidden">{t('common.cancel')}</Button>
          <Button type="submit" form="mfc-category" disabled={busy || !f.name.trim()} className="max-sm:flex-1 sm:min-w-[140px]">
            {busy ? t('common.saving') : t('common.save')}
          </Button>
        </div>
      )}
    >
      <form id="mfc-category" onSubmit={submit} className="grid grid-cols-1 gap-x-8 gap-y-5 p-5 pb-8 sm:grid-cols-2 sm:grid-rows-[auto_1fr]">
        <div className="space-y-5">
          <Labelled label={t('mfc.name')}>
            <input value={f.name} onChange={(e) => set({ name: e.target.value })} required maxLength={60} className={FIELD} />
          </Labelled>
          <Labelled label={t('mfc.nameRu')} hint={t('mfc.nameRuHint')}>
            <input value={f.nameRu} onChange={(e) => set({ nameRu: e.target.value })} maxLength={60} className={FIELD} />
          </Labelled>
        </div>

        <div className="min-w-0 space-y-5 sm:col-start-2 sm:row-span-2 sm:row-start-1">
          <Labelled group label={t('mfc.icon')}>
            <IconPicker
              icon={icon}
              suited={suited}
              taken={categories.filter((c) => c.id !== editing?.id && !c.archived).map((c) => c.icon)}
              look={look}
              onPick={(emoji) => set({ icon: emoji })}
            />
          </Labelled>

          <Labelled group label={t('mfc.color')}>
            <span className="grid grid-cols-9 gap-1">
              {MFC_CHIP_SLOTS.map((_, slot) => (
                <Swatch
                  key={slot}
                  on={look.color === '' && f.colorSlot === slot}
                  fill={categoryColor({ colorSlot: slot })}
                  // Picking a preset drops the custom colour: two selections
                  // showing at once would leave which one wins to guesswork.
                  onClick={() => set({ colorSlot: slot, color: '' })}
                  label={`${t('mfc.color')} ${slot + 1}`}
                />
              ))}
              {/* Any colour at all. The native input is the picker every OS
                  already has — no dependency, and it opens the eyedropper the
                  person's browser ships with. */}
              <label className="relative flex h-11 cursor-pointer items-center justify-center" title={t('mfc.colorCustom')}>
                <Dot on={look.color !== ''} fill={look.color || 'conic-gradient(#e34948,#eda100,#46c02c,#1baf7a,#2a78d6,#4a3aa7,#e87ba4,#e34948)'} />
                <input
                  type="color"
                  value={categoryHex(look)}
                  onChange={(e) => set({ color: e.target.value })}
                  aria-label={t('mfc.colorCustom')}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                />
              </label>
            </span>
            {/* Typed, for a colour that comes from somewhere else — a brand
                sheet, another app, a screenshot someone sampled. */}
            {f.color !== '' && (
              <span className="mt-2 flex items-center gap-2">
                <input
                  type="text"
                  value={f.color}
                  onChange={(e) => set({ color: e.target.value })}
                  onBlur={() => set({ color: look.color && expandHex(look.color) })}
                  placeholder="#RRGGBB"
                  maxLength={7}
                  spellCheck={false}
                  aria-label={t('mfc.colorCustom')}
                  className={`${FIELD} !h-10 !w-32 font-mono`}
                />
                <Button look="quiet" onClick={() => set({ color: '' })} className="!h-10 px-3 text-[13px]">{t('mfc.colorReset')}</Button>
              </span>
            )}
            {faint && (
              <span className="mt-2 flex items-start gap-1.5 text-[12px] leading-snug text-adm-yellow-ink">
                <Icon name="warning" size={14} className="mt-px" />{t('mfc.colorFaint')}
              </span>
            )}
          </Labelled>
        </div>

        <div className="space-y-5">
          <Labelled label={t('mfc.limit')} hint={t('mfc.limitHint')}>
            <MoneyInput value={f.limit} onChange={(limit) => set({ limit })} unit={unitOf(baseCurrency, lang)} placeholder={t('mfc.noLimit')} />
          </Labelled>
          <Labelled label={t('mfc.keywords')} hint={t('mfc.keywordsHint')}>
            <textarea
              value={f.keywords}
              onChange={(e) => set({ keywords: e.target.value })}
              rows={2}
              placeholder="такси, метро, автобус"
              className={`${FIELD} !h-auto resize-y py-2.5`}
            />
          </Labelled>
        </div>
      </form>
    </Sheet>
  )
}

function Dot({ on, fill }: { on: boolean; fill: string }) {
  return <span className={`h-7 w-7 rounded-full ${on ? 'ring-2 ring-adm-ink ring-offset-[3px] ring-offset-adm-card' : ''}`} style={{ background: fill }} />
}

function Swatch({ on, fill, label, onClick }: { on: boolean; fill: string; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} aria-label={label} className={`flex h-11 items-center justify-center ${PRESS}`}>
      <Dot on={on} fill={fill} />
    </button>
  )
}

/**
 * Icons by kind of spending, one kind at a time: a hundred of them in one box
 * is a scroll nobody finishes. What suits the name is offered first, and a word
 * finds the rest. A dot marks the ones other categories already have.
 */
function IconPicker({ icon, suited, taken, look, onPick }: {
  icon: string
  suited: IconChoice[]
  taken: string[]
  look: { colorSlot: number; color?: string }
  onPick: (emoji: string) => void
}) {
  const { t, lang } = useFinanceLang()
  const [query, setQuery] = useState('')
  const chosen = iconFor(icon)
  const [opened, setOpened] = useState<string | null>(null)
  // Until one is opened by hand, the kind the icon itself is of.
  const own = icon === DEFAULT_ICON ? undefined : ICON_GROUPS.find((g) => chosen && g.icons.includes(chosen))
  const group = ICON_GROUPS.find((g) => g.key === opened) ?? own ?? ICON_GROUPS[0]

  const label = (c: IconChoice) => (lang === 'ru' ? c.ru : c.en)
  const busy = new Set(taken.map((emoji) => iconFor(emoji)))
  const q = query.trim().toLowerCase()
  const found = q
    ? [...new Set([...iconsByText(q), ...ICON_CHOICES.filter((c) => `${c.ru} ${c.en}`.toLowerCase().includes(q))])]
    : null

  const cell = (c: IconChoice) => {
    const on = c === chosen
    return (
      <button
        key={c.glyph}
        type="button"
        onClick={() => onPick(c.emoji)}
        aria-pressed={on}
        aria-label={label(c)}
        title={busy.has(c) ? `${label(c)} · ${t('mfc.iconTaken')}` : label(c)}
        className={`relative flex h-12 items-center justify-center rounded-adm-sm ${PRESS} ${on ? '' : 'text-adm-soft hover:bg-adm-pill hover:text-adm-ink'}`}
      >
        {on ? <CategoryIcon category={{ ...look, icon: c.emoji }} size={42} /> : <Glyph name={c.glyph} size={26} />}
        {busy.has(c) && !on && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-adm-dim" aria-hidden="true" />}
      </button>
    )
  }
  const grid = 'grid grid-cols-6 gap-1'

  return (
    <div className="rounded-adm bg-adm-ink/[0.06] p-2">
      <span className="relative block">
        <Icon name="magnifying-glass" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-adm-dim" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault() }}
          placeholder={t('mfc.iconSearch')}
          aria-label={t('mfc.iconSearch')}
          className={`${FIELD} !h-10 !border-transparent !bg-adm-card !pl-9 focus:!border-adm-ink/40 [&::-webkit-search-cancel-button]:hidden`}
        />
      </span>

      {found ? (
        <div className={`${grid} mt-2 min-h-[148px] content-start`}>
          {found.length > 0 ? found.map(cell) : <p className="col-span-6 py-6 text-center text-[13px] text-adm-dim">{t('mfc.iconNone')}</p>}
        </div>
      ) : (
        <>
          {suited.length > 0 && (
            <div className="mt-2 border-b border-adm-line pb-2">
              <p className="px-1.5 pb-1 text-[12px] text-adm-dim">{t('mfc.iconSuits')}</p>
              <div className={grid}>{suited.map(cell)}</div>
            </div>
          )}
          <ScrollStrip current={group.key + lang} className="my-2 gap-1">
            {ICON_GROUPS.map((g) => (
              <Chip key={g.key} on={group === g} onClick={() => setOpened(g.key)} className="!h-9 px-3 text-[12px]">{t(`mfc.icons.${g.key}`)}</Chip>
            ))}
          </ScrollStrip>
          {/* As tall as the fullest kind, so that the form does not jump. */}
          <div className={`${grid} min-h-[148px] content-start`}>{group.icons.map(cell)}</div>
        </>
      )}
    </div>
  )
}
