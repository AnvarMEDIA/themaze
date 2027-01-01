'use client'

import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { CURRENCY_META } from '@/lib/finance/money'
import type { Currency } from '@/lib/finance/types'
import { iconFor } from '@/lib/mfc/icons'
import { categoryColor, tileBackground } from '@/lib/mfc/palette'
import { FIELD, Panel, PanelHead, cx } from '../../ui'
import { GLYPHS } from './glyphs'

/** What only MFC has; everything else is the panel's own (components/admin/ui.tsx). */
export { Bar, Button, Chip, FIELD, FillRow, Figure, Icon, IconButton, IconTile, Labelled, Notice, PRESS, SelectField, TILE, TILES, Triangle, button } from '../../ui'

/** A picture from the category set, solid, in the colour of the text. */
export function Glyph({ name, size = 24 }: { name: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" className="shrink-0">
      <path d={GLYPHS[name] ?? GLYPHS.tag} />
    </svg>
  )
}

/**
 * The mark of a category, the same wherever it is: its picture on a tile of its
 * own colour. No category is an outlined question, not one more colour. An
 * emoji the set has no picture for stays an emoji.
 */
export function CategoryIcon({ category, size = 40 }: {
  category?: { icon: string; colorSlot: number; color?: string } | null
  size?: number
}) {
  const known = category && iconFor(category.icon)
  const glyph = Math.round(size * 0.58)
  return (
    <span
      aria-hidden="true"
      className={cx('shrink-0 flex items-center justify-center leading-none', category ? 'text-adm-ink' : 'border border-dashed border-adm-dim/50 text-adm-dim')}
      style={{
        width: size, height: size, borderRadius: Math.round(size * 0.32), fontSize: Math.round(size * 0.46),
        ...(category ? { background: tileBackground(categoryColor(category)) } : {}),
      }}
    >
      {!category ? <Glyph name="question" size={glyph} /> : known ? <Glyph name={known.glyph} size={glyph} /> : category.icon}
    </span>
  )
}

/** A screen: its width, and the room the bottom bar takes on a phone. */
export function Page({ width = 1400, children }: { width?: number; children: ReactNode }) {
  return (
    <div className="mx-auto px-3 sm:px-4 pt-4 sm:pt-5 pb-[calc(7rem+env(safe-area-inset-bottom))] sm:pb-12" style={{ maxWidth: width }}>
      {children}
    </div>
  )
}

/** A panel, by the name the MFC screens know it. */
export function Card({ as, flush, className, glow, children }: { as?: 'section' | 'div'; flush?: boolean; className?: string; glow?: boolean; children: ReactNode }) {
  return <Panel as={as} flush={flush} glow={glow} className={className}>{children}</Panel>
}
export const CardHead = PanelHead

/** Nothing here yet, and what to do about it. */
export function Empty({ glyph, title, hint, action }: { glyph: string; title: string; hint: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-adm bg-adm-pill text-adm-ink"><Glyph name={glyph} size={30} /></span>
      <p className="text-[18px] font-light text-adm-ink">{title}</p>
      <p className="mt-1 max-w-[36ch] text-[13px] leading-relaxed text-adm-dim">{hint}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

/** What stands after an amount that is being typed. */
export const unitOf = (currency: Currency, lang: string) =>
  currency === 'UZS' ? (lang === 'ru' ? 'сум' : 'so’m') : CURRENCY_META[currency].symbol

/** "1500000" → "1 500 000", with whatever fraction is being typed left alone. */
export function groupDigits(digits: string): string {
  const [whole, ...frac] = digits.split('.')
  return [whole.replace(/\B(?=(\d{3})+$)/g, '\u00A0'), ...frac].join('.')
}

/**
 * Money, in groups of three while it is typed. `value` is plain digits. The
 * caret stays after the digit it was after, whatever spaces come and go.
 */
export function MoneyInput({ value, onChange, unit, placeholder, id }: {
  value: string
  onChange: (v: string) => void
  unit: string
  placeholder?: string
  id?: string
}) {
  const field = useRef<HTMLInputElement>(null)
  const after = useRef<number | null>(null)

  useLayoutEffect(() => {
    const el = field.current
    if (!el || after.current === null) return
    let at = el.value.length
    for (let left = after.current; at > 0 && left > 0; at--) if (/[\d.]/.test(el.value[at - 1])) left--
    el.setSelectionRange(at, at)
    after.current = null
  })

  return (
    <span className="relative block">
      <input
        ref={field}
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={groupDigits(value)}
        placeholder={placeholder}
        onChange={(e) => {
          const { value: typed, selectionEnd } = e.target
          after.current = typed.slice(selectionEnd ?? typed.length).replace(/[^\d.]/g, '').length
          const [whole, ...frac] = typed.replace(',', '.').replace(/[^\d.]/g, '').split('.')
          onChange((frac.length ? `${whole || '0'}.${frac.join('').slice(0, 2)}` : whole).replace(/^0+(?=\d)/, '').slice(0, 18))
        }}
        className={cx(FIELD, 'pr-16 tabular-nums')}
      />
      <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-[13px] text-adm-dim">{unit}</span>
    </span>
  )
}
