'use client'

import { forwardRef, useLayoutEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { CURRENCY_META } from '@/lib/finance/money'
import type { Currency } from '@/lib/finance/types'
import { iconFor } from '@/lib/mfc/icons'
import { MFC_THEME, categoryColor, tileColors } from '@/lib/mfc/palette'
import { CONTROLS, GLYPHS } from './glyphs'

/**
 * The pieces every MFC screen is made of. Colours are the `mfc-*` tokens
 * (lib/mfc/palette.ts), sizes follow one scale:
 *
 *   text     12 for what explains, 14 for what is read, 15 for a card's
 *            heading, 18 for a figure, 24 for the screen's title
 *   corners  20 on a card, 12 on a control, a third of its side on a tile
 *   targets  44 high on a phone, 40 on a desktop
 *
 * Motion is transform and opacity, 150–200 ms, ease-out; a press scales to .97.
 */

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')
/** Every pressable: what changes, how fast, and how it answers a press. */
export const PRESS = 'transition-[background-color,border-color,color,opacity,transform] duration-150 ease-out active:scale-[0.97] disabled:opacity-40 disabled:pointer-events-none'

/* ── icons ──────────────────────────────────────────────────────────────── */

/** A control's glyph. Says nothing by itself: the button it is in has a name. */
export function Icon({ name, size = 16, className }: { name: keyof typeof CONTROLS; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" className={cx('shrink-0', className)}>
      <path d={CONTROLS[name]} />
    </svg>
  )
}

/** A two-tone picture from the category set, in the colour of the text. */
export function Glyph({ name, size = 24 }: { name: string; size?: number }) {
  const [soft, lines] = GLYPHS[name] ?? GLYPHS.tag
  return (
    <svg width={size} height={size} viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" className="shrink-0">
      <path d={soft} opacity="0.28" />
      <path d={lines} />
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
      className={cx('shrink-0 flex items-center justify-center leading-none', !category && 'border border-dashed border-mfc-dim/50 text-mfc-dim')}
      style={{
        width: size, height: size, borderRadius: Math.round(size * 0.32), fontSize: Math.round(size * 0.46),
        ...(category ? tileColors(categoryColor(category)) : {}),
      }}
    >
      {!category ? <Glyph name="question" size={glyph} /> : known ? <Glyph name={known.glyph} size={glyph} /> : category.icon}
    </span>
  )
}

/* ── layout ─────────────────────────────────────────────────────────────── */

/** A screen: its width, and the room the bottom bar takes on a phone. */
export function Page({ width = 1400, children }: { width?: number; children: ReactNode }) {
  return (
    <div className="mx-auto px-4 sm:px-6 pt-5 sm:pt-7 pb-[calc(7rem+env(safe-area-inset-bottom))] sm:pb-12" style={{ maxWidth: width }}>
      {children}
    </div>
  )
}

export function Card({ as: Tag = 'section', flush = false, className, children }: {
  as?: 'section' | 'div'
  /** Rows that reach the edges bring their own padding. */
  flush?: boolean
  className?: string
  children: ReactNode
}) {
  return <Tag className={cx('rounded-mfc-card border border-mfc-line bg-mfc-card', !flush && 'p-5', className)}>{children}</Tag>
}

export function CardHead({ title, hint, action, className }: { title: string; hint?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cx('flex items-start justify-between gap-3', className)}>
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold leading-snug text-mfc-ink">{title}</h2>
        {hint && <p className="mt-1 text-[12px] leading-snug text-mfc-dim">{hint}</p>}
      </div>
      {action}
    </div>
  )
}

/** Nothing here yet, and what to do about it. */
export function Empty({ glyph, title, hint, action }: { glyph: string; title: string; hint: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-[18px] bg-mfc-inset text-mfc-dim"><Glyph name={glyph} size={30} /></span>
      <p className="text-[15px] font-semibold text-mfc-ink">{title}</p>
      <p className="mt-1 max-w-[36ch] text-[13px] leading-relaxed text-mfc-dim">{hint}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function Notice({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-mfc-card border border-mfc-warn/25 bg-mfc-warn/[0.07] px-4 py-3">
      <span className="flex min-w-0 flex-1 basis-56 items-start gap-2.5 text-[13px] leading-snug text-[#EBDCB0]">
        <Icon name="warning" size={18} className="text-mfc-warn" />
        <span>{children}</span>
      </span>
      {action}
    </div>
  )
}

/* ── controls ───────────────────────────────────────────────────────────── */

const LOOK = {
  main: 'bg-mfc-lime text-mfc-black font-bold hover:bg-mfc-lime-hi',
  calm: 'border border-mfc-line bg-mfc-inset text-mfc-soft font-medium hover:border-mfc-dim/40 hover:text-mfc-ink',
  quiet: 'text-mfc-dim font-medium hover:bg-mfc-inset hover:text-mfc-ink',
  danger: 'text-mfc-bad font-medium hover:bg-mfc-bad/10',
}

/** Also for a link that looks like a button: `<Link className={button('calm')}>`. */
export const button = (look: keyof typeof LOOK = 'main', className?: string) =>
  cx('inline-flex h-11 sm:h-10 items-center justify-center gap-2 whitespace-nowrap rounded-mfc-ctl px-4 text-[14px]', PRESS, LOOK[look], className)

export function Button({ look, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { look?: keyof typeof LOOK }) {
  return <button type="button" {...rest} className={button(look, className)} />
}

/** A button that is only a glyph. The name is said, and shown on hover. */
export const IconButton = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: keyof typeof CONTROLS
  label: string
  /** What it does, when that takes more than its name. */
  hint?: string
}>(function IconButton({ icon, label, hint, className, ...rest }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={hint ?? label}
      {...rest}
      className={cx('inline-flex h-11 w-11 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-mfc-ctl text-mfc-dim hover:bg-mfc-inset hover:text-mfc-ink', PRESS, className)}
    >
      <Icon name={icon} size={18} />
    </button>
  )
})

/** One of several: a day, a currency, a time zone, a group of icons. */
export function Chip({ on, className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { on: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      {...rest}
      className={cx(
        'inline-flex h-10 sm:h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-[13px] font-medium', PRESS,
        on ? 'border-mfc-lime/35 bg-mfc-lime/[0.12] text-mfc-lime' : 'border-mfc-line text-mfc-soft hover:border-mfc-dim/40 hover:text-mfc-ink',
        className,
      )}
    >
      {children}
    </button>
  )
}

/* ── fields ─────────────────────────────────────────────────────────────── */

// 16px on a phone: below that iOS zooms the page into the field.
export const FIELD = 'h-11 w-full min-w-0 rounded-mfc-ctl border border-mfc-line bg-mfc-inset px-3.5 text-[16px] sm:text-[14px] text-mfc-ink placeholder:text-mfc-dim transition-colors duration-150 hover:border-mfc-dim/40 focus:border-mfc-lime focus:outline-none'

export function Labelled({ label, hint, children, group = false }: {
  label: string
  hint?: ReactNode
  children: ReactNode
  /** Several controls under one name: a <label> would press the first of them. */
  group?: boolean
}) {
  const Tag = group ? 'div' : 'label'
  return (
    <Tag className="block" {...(group ? { role: 'group', 'aria-label': label } : {})}>
      <span className="mb-1.5 block text-[13px] font-medium text-mfc-soft">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-[12px] leading-snug text-mfc-dim">{hint}</span>}
    </Tag>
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
      <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-[13px] text-mfc-dim">{unit}</span>
    </span>
  )
}

/** The system's own list, which a phone opens full-width, with a drawn arrow. */
export function SelectField({ className, children, ...rest }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className={cx('relative block', className)}>
      <select {...rest} className={cx(FIELD, 'cursor-pointer appearance-none truncate pr-9')}>{children}</select>
      <Icon name="caret-down" size={13} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-mfc-dim" />
    </span>
  )
}

/* ── marks ──────────────────────────────────────────────────────────────── */

/**
 * A bar of `part` (0–1) of its track. It is moved, not resized: the browser
 * lays nothing out, and the end stays round.
 */
export function Bar({ part, color, className }: { part: number; color: string; className?: string }) {
  return (
    <span className={cx('block h-1.5 overflow-hidden rounded-full', className)} style={{ background: MFC_THEME.line }}>
      <span
        className="block h-full rounded-full transition-transform duration-300 ease-out motion-reduce:transition-none"
        style={{ background: color, transform: `translateX(${Math.min(Math.max(part, 0), 1) * 100 - 100}%)` }}
      />
    </span>
  )
}
