'use client'

import type { ReactNode } from 'react'
import { useSay } from './lang'
import { Button, FIELD, Icon, IconTile, TILE, cx, segment, type IconName } from './ui'

/**
 * Letters on the left, the one being read on the right: inquiries, briefs and
 * internship applications are read the same way. On a wide screen each side
 * scrolls by itself; on a phone there is one side at a time, with a way back.
 */
export function Inbox({ reading, onBack, back, list, children }: {
  /** One is open, which on a phone hides the list. */
  reading: boolean
  onBack: () => void
  back: string
  list: ReactNode
  children: ReactNode
}) {
  // 124: the bar at the top, the row of sections under it, and the gap below.
  const side = 'min-w-0 rounded-adm-lg bg-adm-panel lg:flex lg:h-[calc(100dvh-124px)] lg:flex-col lg:overflow-hidden'
  return (
    <div className="mx-auto grid max-w-[1400px] gap-2 px-3 pb-3 max-sm:pt-2 sm:px-4 lg:grid-cols-[380px_minmax(0,1fr)]">
      <div className={cx(side, reading && 'max-lg:hidden')}>{list}</div>
      <div className={cx(side, !reading && 'max-lg:hidden')}>
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
          <Button look="calm" onClick={onBack} className="mb-5 lg:hidden"><Icon name="caret-left" size={14} />{back}</Button>
          {children}
        </div>
      </div>
    </div>
  )
}

export function InboxSearch({ value, onChange, label, placeholder }: { value: string; onChange: (v: string) => void; label: string; placeholder: string }) {
  return (
    <div className="relative">
      <Icon name="magnifying-glass" size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-adm-dim" />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} placeholder={placeholder} className={cx(FIELD, '!bg-adm-card pl-10')} />
    </div>
  )
}

/** All, unread, read: how many are under each. */
export function InboxFilter<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { id: T; name: string; count: number }[] }) {
  return (
    <div className="grid grid-cols-3 gap-1">
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)} className={segment(value === o.id, 'justify-center !px-2')}>
          {o.name} <span className="tabular-nums text-adm-dim">{o.count}</span>
        </button>
      ))}
    </div>
  )
}

/** A letter in the list: who, about what, when. The one being read is white. */
export function InboxRow({ name, text, when, unread, on, mark, onOpen }: {
  name: string; text: string; when: string; unread?: boolean; on: boolean; mark?: ReactNode; onOpen: () => void
}) {
  const say = useSay()
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-current={on ? 'true' : undefined}
      className={cx(TILE, 'block w-full px-4 py-3 text-left transition-[background-color,transform] duration-150 ease-out hover:bg-adm-pill active:scale-[0.99]', on && '!bg-adm-pill shadow-adm')}
    >
      <span className="flex items-center justify-between gap-3">
        <span className="truncate text-[14px] text-adm-ink">{name}</span>
        {unread && <span className="h-2 w-2 shrink-0 rounded-full bg-adm-red"><span className="sr-only">{say('New', 'Новое')}</span></span>}
      </span>
      <span className="mt-0.5 block truncate text-[13px] text-adm-dim">{text}</span>
      <span className="mt-1 flex items-center gap-2 text-[12px] text-adm-dim">{when}{mark}</span>
    </button>
  )
}

export const InboxWait = () => (
  <div className="space-y-[3px]">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="h-[76px] animate-pulse rounded-adm bg-adm-card" />)}</div>
)

/** Nothing here: an empty list, or nothing picked yet. */
export function InboxNone({ icon, title, hint }: { icon: IconName; title: string; hint?: string }) {
  return (
    <div className="flex h-full min-h-[220px] flex-col items-center justify-center px-6 py-12 text-center">
      <IconTile name={icon} size={52} />
      <p className="mt-4 text-[15px] text-adm-ink">{title}</p>
      {hint && <p className="mt-1 text-[13px] text-adm-dim">{hint}</p>}
    </div>
  )
}

/** A name and what was written beside it, as a tile. */
export function Said({ label, children, href, wide, mono }: { label: string; children?: ReactNode; href?: string; wide?: boolean; mono?: boolean }) {
  if (children === undefined || children === null || children === '') return null
  const out = href?.startsWith('http')
  return (
    <div className={cx(TILE, 'px-4 py-3', wide && 'sm:col-span-2')}>
      <p className="text-[12px] text-adm-dim">{label}</p>
      {href
        ? <a href={href} {...(out ? { target: '_blank', rel: 'noopener noreferrer' } : {})} className="mt-1 inline-block break-all text-[15px] text-adm-ink underline decoration-adm-ink/25 underline-offset-4 transition-colors duration-150 hover:decoration-adm-ink">{children}</a>
        : <div className={cx('mt-1 whitespace-pre-wrap break-words text-[15px] leading-relaxed text-adm-ink', mono && 'font-mono !text-[13px]')}>{children}</div>}
    </div>
  )
}
