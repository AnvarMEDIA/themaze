'use client'

import Link from 'next/link'
import { forwardRef, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react'
import { tone, type AdminColor } from '@/lib/admin/theme'
import { ICONS } from './icons'

/**
 * The pieces every admin, Finance and MFC screen is made of.
 *
 *   surfaces  the page is grey, a panel on it is lighter, a tile on the panel
 *             is almost white. Tiles touch (3px between them), panels are 6–8
 *             apart. Nothing has an outline: the step in tone is the edge.
 *   text      12 for what explains, 14 for what is read, 20 for a panel's
 *             heading and 28 for a screen's, both light. Figures are light too,
 *             and large: size says "this is the number", not weight.
 *   corners   22 on a panel, 16 on a tile, 12 on a control
 *   colour    black on warm grey. Red is the one thing to press; green and red
 *             triangles say which way a figure went. A glow is decoration.
 *   targets   44 high on a phone, 40 on a desktop
 *
 * Motion is transform, opacity and colour, 150–200 ms, ease-out; a press
 * scales to .97.
 */

export type IconName = keyof typeof ICONS
export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')
/** Every pressable: what changes, how fast, and how it answers a press. */
export const PRESS = 'transition-[background-color,border-color,color,opacity,transform] duration-150 ease-out active:scale-[0.97] disabled:opacity-40 disabled:pointer-events-none'

/* ── icons ──────────────────────────────────────────────────────────────── */

/** Says nothing by itself: the button or the row it is in has a name. */
export function Icon({ name, size = 16, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" className={cx('shrink-0', className)}>
      <path d={ICONS[name]} />
    </svg>
  )
}

/** An icon on a white tile: the mark of a row, a card, a window. */
export function IconTile({ name, size = 40, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <span className={cx('flex shrink-0 items-center justify-center rounded-adm-sm bg-adm-pill text-adm-ink', className)} style={{ width: size, height: size }}>
      <Icon name={name} size={Math.round(size * 0.45)} />
    </span>
  )
}

/** ▲ or ▼ beside a figure. Green is good, which is not always up. */
export function Triangle({ up, good = up, size = 9, className }: { up: boolean; good?: boolean; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 10 10" aria-hidden="true" className={cx('shrink-0', good ? 'text-adm-green' : 'text-adm-red', !up && 'rotate-180', className)}>
      <path d="M5 1.2 9.4 8.6H.6Z" fill="currentColor" stroke="currentColor" strokeWidth=".8" strokeLinejoin="round" />
    </svg>
  )
}

/* ── surfaces ───────────────────────────────────────────────────────────── */

/** A group of tiles with a name. `flush` leaves the padding to what is in it. */
export function Panel({ as: Tag = 'section', flush = false, glow = false, className, style, children }: {
  as?: 'section' | 'div'
  flush?: boolean
  /** Soft colours along the bottom edge. For the one panel a screen is about. */
  glow?: boolean
  className?: string
  style?: CSSProperties
  children: ReactNode
}) {
  return <Tag style={style} className={cx('min-w-0 rounded-adm-lg bg-adm-panel', !flush && 'p-4 sm:p-5', glow && 'adm-glow', className)}>{children}</Tag>
}

/** A panel's heading, and on the right what can be done with it. */
export function PanelHead({ title, hint, action, className }: { title: ReactNode; hint?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cx('flex flex-wrap items-start justify-between gap-x-4 gap-y-3', className)}>
      <div className="min-w-0">
        <h2 className="text-[20px] font-light leading-tight tracking-[-0.01em] text-adm-ink">{title}</h2>
        {hint && <p className="mt-1.5 text-[12px] leading-snug text-adm-dim">{hint}</p>}
      </div>
      {action}
    </div>
  )
}

/** The room round a heading that stands over tiles reaching the panel's edge. */
export const HEAD = 'px-3 pb-4 pt-3 sm:px-4 sm:pt-4'

/** Tiles side by side, three pixels apart, inside a panel. */
export const TILES = 'grid gap-[3px]'
export const TILE = 'min-w-0 rounded-adm bg-adm-card'

/** A screen's name, a line about it, and what can be done on it. */
export function PageTitle({ title, hint, action, back }: { title: ReactNode; hint?: ReactNode; action?: ReactNode; /** Above the name: the screen it was opened from. */ back?: { href: string; name: string } }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        {back && <Link href={back.href} className={button('quiet', '-ml-3 mb-1 !px-3 text-[13px]')}><Icon name="caret-left" size={13} />{back.name}</Link>}
        <h1 className="break-words text-[26px] font-light leading-tight tracking-[-0.02em] text-adm-ink sm:text-[30px]">{title}</h1>
        {hint && <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-adm-dim">{hint}</p>}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
    </div>
  )
}

/** The frame every screen of the panel stands in. */
export const PAGE = 'mx-auto max-w-[1400px] px-3 py-4 sm:px-4 sm:py-5'

/** A panel that opens: what is needed now and then. */
export function Fold({ title, count, open, children }: { title: string; count?: number; open?: boolean; children: ReactNode }) {
  return (
    <details open={open} className="group rounded-adm-lg bg-adm-panel">
      <summary className={cx('flex cursor-pointer select-none list-none items-center gap-3 rounded-adm-lg p-4 text-[20px] font-light leading-tight tracking-[-0.01em] text-adm-ink sm:p-5 [&::-webkit-details-marker]:hidden', PRESS)}>
        <span className="min-w-0 flex-1">{title}{count !== undefined && <span className="ml-2 text-[13px] tabular-nums text-adm-dim">{count}</span>}</span>
        <Icon name="caret-down" size={15} className="text-adm-soft transition-transform duration-150 ease-out group-open:rotate-180" />
      </summary>
      <div className="space-y-5 px-4 pb-4 sm:px-5 sm:pb-5">{children}</div>
    </details>
  )
}

/** Nothing here: what will be, and the button that makes the first one. */
export function Empty({ title, hint, children, className }: { title: ReactNode; hint?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <div className={cx('px-4 py-12 text-center', className)}>
      <p className="text-[20px] font-light leading-snug text-adm-ink">{title}</p>
      {hint && <p className="mx-auto mt-1.5 max-w-[56ch] text-[13px] leading-relaxed text-adm-dim">{hint}</p>}
      {children && <div className="mt-5 flex flex-wrap items-center justify-center gap-1.5">{children}</div>}
    </div>
  )
}

/* ── controls ───────────────────────────────────────────────────────────── */

const LOOK = {
  main: 'bg-adm-red text-adm-on-red font-medium hover:bg-adm-red-hi',
  calm: 'bg-adm-ink/[0.07] text-adm-ink font-medium hover:bg-adm-ink/[0.12]',
  // On the grey page, where a grey button would sink.
  pill: 'bg-adm-pill text-adm-ink font-medium hover:bg-adm-card',
  quiet: 'text-adm-soft font-medium hover:bg-adm-ink/[0.06] hover:text-adm-ink',
  danger: 'text-adm-red-ink font-medium hover:bg-adm-red/10',
}

/** Also for a link that looks like a button: `<Link className={button('calm')}>`. */
export const button = (look: keyof typeof LOOK = 'main', className?: string) =>
  cx('inline-flex h-11 sm:h-10 items-center justify-center gap-2 whitespace-nowrap rounded-adm-sm px-4 text-[14px]', PRESS, LOOK[look], className)

export function Button({ look, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { look?: keyof typeof LOOK }) {
  return <button type="button" {...rest} className={button(look, className)} />
}

/** A button that is only a glyph. The name is said, and shown on hover. */
export const IconButton = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: IconName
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
      className={cx('inline-flex h-11 w-11 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-adm-sm text-adm-soft hover:bg-adm-ink/[0.06] hover:text-adm-ink', PRESS, className)}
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
        'inline-flex h-10 sm:h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-adm-sm px-3.5 text-[13px] font-medium', PRESS,
        on ? 'bg-adm-ink text-adm-page' : 'bg-adm-ink/[0.06] text-adm-soft hover:bg-adm-ink/[0.1] hover:text-adm-ink',
        className,
      )}
    >
      {children}
    </button>
  )
}

/** One of a row of pills that touch: the chosen one is white, the rest nearly so. */
export const segment = (on: boolean, className?: string) =>
  cx('inline-flex h-11 sm:h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-adm-sm px-4 text-[13px] font-medium', PRESS,
    on ? 'bg-adm-pill text-adm-ink shadow-adm' : 'text-adm-soft hover:bg-adm-pill/50 hover:text-adm-ink', className)

/** Six dots to take a row or a card by; `title` says so in the panel's language. */
export const Handle = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement>>(function Handle({ className, ...rest }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      {...rest}
      className={cx('flex h-10 w-8 shrink-0 cursor-grab touch-none select-none items-center justify-center rounded-[10px] text-adm-dim transition-colors duration-150 hover:bg-adm-ink/[0.06] hover:text-adm-ink active:cursor-grabbing', className)}
    >
      <Icon name="dots-six-vertical" size={18} />
    </button>
  )
})

/** What a card lifted off the page looks like while it is carried. */
export const LIFTED = { scale: 1.01, boxShadow: `0 24px 60px -12px ${tone('shade', 0.35)}`, borderRadius: 22, zIndex: 10 }

/* ── fields ─────────────────────────────────────────────────────────────── */

// 16px on a phone: below that iOS zooms the page into the field.
export const FIELD = 'h-11 w-full min-w-0 rounded-adm-sm border border-transparent bg-adm-ink/[0.06] px-3.5 text-[16px] sm:text-[14px] text-adm-ink placeholder:text-adm-dim transition-colors duration-150 hover:bg-adm-ink/[0.08] focus:border-adm-ink/40 focus:outline-none'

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
      <span className="mb-1.5 block text-[13px] font-medium text-adm-soft">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-[12px] leading-snug text-adm-dim">{hint}</span>}
    </Tag>
  )
}

/** The system's own list, which a phone opens full-width, with a drawn arrow. */
export function SelectField({ className, children, ...rest }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className={cx('relative block', className)}>
      <select {...rest} className={cx(FIELD, 'cursor-pointer appearance-none truncate pr-9')}>{children}</select>
      <Icon name="caret-down" size={13} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-adm-dim" />
    </span>
  )
}

/** On or off, at once: nothing else has to be pressed for it. */
export function Switch({ on, onChange, label, disabled, className }: { on: boolean; onChange: (on: boolean) => void; label: string; disabled?: boolean; className?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={cx('relative inline-flex h-7 w-12 shrink-0 items-center rounded-full', PRESS, on ? 'bg-adm-red' : 'bg-adm-ink/[0.16]', className)}
    >
      <span className={cx('h-[22px] w-[22px] rounded-full bg-white shadow-adm transition-transform duration-150 ease-out', on ? 'translate-x-[23px]' : 'translate-x-[3px]')} />
    </button>
  )
}

/** The shape of what is coming: one block, as tall as `className` says. */
export const Blank = ({ className }: { className?: string }) => <div aria-hidden className={cx('rounded-adm-lg bg-adm-panel motion-safe:animate-pulse', className)} />

/** Where files are dropped, or chosen by pressing it. Spread `getRootProps()` of react-dropzone into it. */
export const DropZone = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement> & { active: boolean }>(function DropZone({ active, className, ...rest }, ref) {
  return (
    <div
      ref={ref}
      {...rest}
      className={cx('cursor-pointer rounded-adm px-4 py-7 text-center text-[13px] text-adm-soft transition-colors duration-150', active ? 'bg-adm-pill text-adm-ink shadow-adm' : 'bg-adm-ink/[0.06] hover:bg-adm-ink/[0.09]', className)}
    />
  )
})

/** A text of several lines looks like the other fields. */
export const AREA = `${FIELD} !h-auto resize-y py-3 leading-relaxed`

/* ── figures ────────────────────────────────────────────────────────────── */

/**
 * "113,7 млн сум": the digits large and thin, what they are in small beside
 * them. It stays one line of text, so it is read and copied whole.
 */
export function Figure({ text, className, unit = 'text-[0.42em]' }: { text: string; className?: string; unit?: string }) {
  const m = /^([−–-]?[^\d−–-]{0,4})([\d][\d\s\u00A0\u202F.,]*\d|\d)(.*)$/.exec(text)
  if (!m) return <span className={className}>{text}</span>
  const [, before, digits, after] = m
  return (
    <span className={cx('font-extralight tracking-[-0.045em]', className)}>
      {before}{digits}
      {after && <span className={cx('font-normal tracking-normal text-adm-dim', unit)}>{after}</span>}
    </span>
  )
}

/**
 * A figure with its name, what it means, and where it leads. The corner glows
 * green or red when the figure went somewhere.
 */
export function Insight({ label, title, text, value, mark, href, glow, small = false, loading = false, children, className }: {
  /** Small, above: how much it matters, or what it is counted over. */
  label?: ReactNode
  title: string
  text?: ReactNode
  value?: string
  /** A triangle or a sign before the figure. */
  mark?: ReactNode
  href?: string
  glow?: 'green' | 'red' | 'yellow' | 'blue'
  /** For an amount with its currency, which is longer than a count. */
  small?: boolean
  loading?: boolean
  children?: ReactNode
  className?: string
}) {
  const body = (
    <>
      <span className="flex items-start justify-between gap-3">
        <span className="min-w-0">
          {label && <span className="mb-1 block text-[12px] text-adm-dim">{label}</span>}
          <span className="block text-[15px] font-normal leading-snug text-adm-ink">{title}</span>
          {text && <span className="mt-1 block text-[12px] leading-snug text-adm-dim">{text}</span>}
        </span>
        {href && <Icon name="arrow-up-right" size={15} className="mt-0.5 text-adm-soft transition-transform duration-150 ease-out [@media(hover:hover)]:group-hover:translate-x-0.5 [@media(hover:hover)]:group-hover:-translate-y-0.5" />}
      </span>
      {children}
      {value !== undefined && (
        <span className="mt-auto flex items-start justify-end gap-1.5 pt-5 text-adm-ink">
          {mark && <span className="mt-2">{mark}</span>}
          {loading
            ? <span aria-hidden className="h-[clamp(34px,10vw,48px)] w-16 rounded-adm-sm bg-adm-ink/[0.06] motion-safe:animate-pulse" />
            : <Figure text={value} className={cx('text-right leading-none', small ? 'text-[clamp(22px,6.6vw,30px)]' : 'text-[clamp(34px,10vw,48px)]')} unit="text-[13px]" />}
        </span>
      )}
    </>
  )
  const look = cx(TILE, 'group flex min-h-[132px] flex-col p-4', glow && `adm-glow-${glow}`, className)
  return href
    ? <Link href={href} className={cx(look, 'transition-[background-color,transform] duration-150 ease-out hover:bg-adm-pill active:scale-[0.99]')}>{body}</Link>
    : <div className={look}>{body}</div>
}

/* ── rows ───────────────────────────────────────────────────────────────── */

/** The tint a row is filled with: grey at the edge, the colour from below. */
export const fillOf = (color: string) =>
  `radial-gradient(90% 180% at 42% 130%, color-mix(in srgb, ${color} 42%, transparent), color-mix(in srgb, ${color} 12%, transparent) 62%, transparent), ${tone('ink', 0.075)}`

/**
 * A row of a list that is also its own bar: the tint reaches as far as its
 * part of the largest one. The name, the amount and the count are written on
 * it, so the tint repeats what is said and is not the only thing saying it.
 * Small words on a tint are `soft`: `dim` and the coloured inks go under 4.5:1 there.
 */
export function FillRow({ part, color, icon, children, count, value, href, className, arrow = Boolean(href), ...rest }: {
  /** 0–1. */
  part: number
  color: string
  icon?: ReactNode
  children: ReactNode
  /** "4", with what it is out of in small beside it. */
  count?: ReactNode
  value: ReactNode
  href?: string
  arrow?: boolean
  className?: string
  onMouseEnter?: () => void
  onMouseLeave?: () => void
}) {
  const p = Math.min(Math.max(part, 0), 1)
  const body = (
    <>
      {p > 0 && <span aria-hidden="true" className="absolute inset-y-0 left-0 rounded-adm" style={{ width: `${Math.max(p * 100, 2.5)}%`, background: fillOf(color) }} />}
      {icon && <span className="relative flex w-5 shrink-0 justify-center text-adm-ink">{icon}</span>}
      <span className="relative min-w-0 flex-1 text-[14px] leading-snug text-adm-ink">{children}</span>
      {count !== undefined && <span className="relative shrink-0 text-[12px] tabular-nums text-adm-soft">{count}</span>}
      <span className="relative shrink-0 text-[14px] tabular-nums text-adm-ink">{value}</span>
      {arrow && <Icon name="arrow-up-right" size={14} className="relative text-adm-soft" />}
    </>
  )
  const look = cx(TILE, 'relative flex min-h-[52px] items-center gap-3 overflow-hidden px-4 py-2.5', className)
  return href
    ? <Link href={href} {...rest} className={cx(look, 'transition-[background-color,opacity,transform] duration-150 ease-out hover:bg-adm-pill active:scale-[0.99]')}>{body}</Link>
    : <div {...rest} className={look}>{body}</div>
}

/** A word about a row, and the colour that word has everywhere else. */
export function Tag({ color, className, children }: { color?: string; className?: string; children: ReactNode }) {
  return (
    <span className={cx('inline-flex h-6 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-adm-ink/[0.06] px-2.5 text-[12px] text-adm-soft', className)}>
      {color && <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />}
      {children}
    </span>
  )
}

/** Figures in columns, inside a tile. Lines between rows, none round the table. */
export const TABLE = 'w-full text-[13px] [&_td]:whitespace-nowrap [&_th]:whitespace-nowrap [&_th]:py-3 [&_th]:text-[12px] [&_th]:font-normal [&_th]:text-adm-dim [&_thead_tr]:text-left [&_tbody_tr]:border-t [&_tbody_tr]:border-adm-line'

export const dot = (color: AdminColor) => ({ background: tone(color) })

/**
 * A bar of `part` (0–1) of its track. It is moved, not resized: the browser
 * lays nothing out, and the end stays round.
 */
export function Bar({ part, color, className }: { part: number; color: string; className?: string }) {
  return (
    <span className={cx('block h-1.5 overflow-hidden rounded-full bg-adm-step1', className)}>
      <span
        className="block h-full rounded-full transition-transform duration-300 ease-out motion-reduce:transition-none"
        style={{ background: color, transform: `translateX(${Math.min(Math.max(part, 0), 1) * 100 - 100}%)` }}
      />
    </span>
  )
}

/* ── notes ──────────────────────────────────────────────────────────────── */

export function Notice({ icon = 'warning', children, action, className }: { icon?: IconName; children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cx('mb-2 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-adm-lg bg-adm-card px-4 py-3 adm-glow-yellow', className)}>
      <span className="flex min-w-0 flex-1 basis-56 items-center gap-3 text-[13px] leading-snug text-adm-ink">
        <IconTile name={icon} size={38} className="shadow-adm" />
        <span>{children}</span>
      </span>
      {action}
    </div>
  )
}
