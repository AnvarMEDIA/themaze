'use client'

import { useEffect, useId, useRef, useState } from 'react'
import {
  COUNTING_SINCE, PRESETS, calendarRanges, earliestDay, isIsoDate, type Period,
} from '@/lib/stats/periods'
import { Button, Chip, FIELD, Icon, segment } from '../ui'
import { useWords } from './format'

/**
 * The period the statistics are shown for: today, yesterday, 7, 30 or 90
 * days, a year, or any span of dates.
 *
 * From 640px up it is one row. On a phone the seven choices are a grid of
 * two rows, every label whole: a row cut off at the screen's edge would
 * hide the last ones.
 */

/**
 * Any span of dates: the calendar spans asked for most, one tap each, and
 * two native date fields, which on a phone open the system's own picker.
 * Reversed dates are swapped; one date in both fields is that one day. Days
 * before the counter started, or older than the 400 kept, are not offered.
 */
function RangePanel({ id, from, to, today, onApply, onClose }: {
  id: string; from: string; to: string; today: string
  onApply: (from: string, to: string) => void
  onClose: () => void
}) {
  const { say, day, range } = useWords()
  const min = COUNTING_SINCE > earliestDay(today) ? COUNTING_SINCE : earliestDay(today)
  const [a, setA] = useState(from < min ? min : from)
  const [b, setB] = useState(to < min ? min : to)
  const panel = useRef<HTMLDivElement>(null)
  // The first thing in the panel takes the focus: a named span when there is one, else the first date.
  useEffect(() => { panel.current?.querySelector<HTMLElement>('button, input')?.focus() }, [])

  // Named spans that hold at least one counted day, cut to the counted days.
  const named = calendarRanges(today)
    .filter((r) => r.to >= min)
    .map((r) => ({ ...r, from: r.from < min ? min : r.from }))

  const ok = isIsoDate(a) && isIsoDate(b)
  // 16px on a phone: below that, iOS zooms the page in when the field is focused.
  const field = `mt-1.5 block ${FIELD}`

  return (
    <div
      ref={panel}
      id={id}
      role="group"
      aria-label={say('Own period', 'Свой период')}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }}
      className="stats-panel rounded-adm-lg bg-adm-card p-4 shadow-adm"
    >
      {named.length > 0 && (
        <div className="mb-4 flex flex-wrap gap-2">
          {named.map((r) => (
            <Chip key={r.id} on={r.from === a && r.to === b} onClick={() => onApply(r.from, r.to)} title={range(r.from, r.to, today)}>{say(...r.label)}</Chip>
          ))}
        </div>
      )}
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (!ok) return
          const [f, t] = a <= b ? [a, b] : [b, a]
          onApply(f, t)
        }}
      >
        <label className="min-w-0 flex-1 basis-[8.5rem] text-[13px] font-medium text-adm-soft sm:flex-none sm:basis-auto">
          {say('From', 'С')}
          <input type="date" required value={a} min={min} max={today} onChange={(e) => setA(e.target.value)} className={field} />
        </label>
        <label className="min-w-0 flex-1 basis-[8.5rem] text-[13px] font-medium text-adm-soft sm:flex-none sm:basis-auto">
          {say('To', 'По')}
          <input type="date" required value={b} min={min} max={today} onChange={(e) => setB(e.target.value)} className={field} />
        </label>
        <div className="flex w-full gap-2 sm:w-auto">
          <Button type="submit" disabled={!ok} className="!h-11">{say('Show', 'Показать')}</Button>
          <Button look="calm" onClick={onClose} className="!h-11">{say('Cancel', 'Отмена')}</Button>
        </div>
      </form>
      <p className="mt-3 text-[12px] text-adm-dim">
        {say(
          `Counted since ${day(min, today)}. For a single day, pick the same date in both fields.`,
          `Счёт идёт с ${day(min, today)}. Для одного дня выберите одну и ту же дату в обоих полях.`,
        )}
      </p>
    </div>
  )
}

export function PeriodBar({ period, ready, range, onPick }: {
  period: Period
  /** Whether the period is settled: until then no choice is shown as taken. */
  ready: boolean
  /** The period on screen and today, once the first numbers are in: what the dates panel opens on. */
  range: { from: string; to: string; today: string } | null
  onPick: (period: Period) => void
}) {
  const words = useWords()
  const { say } = words
  const [picking, setPicking] = useState(false)
  const datesButton = useRef<HTMLButtonElement>(null)
  const panelId = useId()

  const pick = (p: Period) => { setPicking(false); onPick(p) }
  const custom = ready && period.kind === 'custom'
  const dates = period.kind === 'custom' ? words.range(period.from, period.to, range?.today ?? period.to) : null

  return (
    <div className="space-y-2">
      <div role="group" aria-label={say('Period', 'Период')} className="grid grid-cols-4 gap-1 rounded-adm bg-adm-panel/70 p-[3px] sm:inline-flex">
        {PRESETS.map((p) => {
          const active = ready && period.kind === 'preset' && period.preset === p.id
          return (
            <button key={p.id} type="button" onClick={() => pick({ kind: 'preset', preset: p.id })} aria-pressed={active} className={segment(active, 'min-w-0 justify-center !px-1 sm:!px-3.5')}>
              {say(...p.label)}
            </button>
          )
        })}
        <button
          ref={datesButton}
          type="button"
          onClick={() => setPicking((open) => !open)}
          disabled={!range}
          aria-expanded={picking}
          aria-controls={panelId}
          aria-label={custom && dates ? say(`Own period: ${dates}. Change the dates`, `Свой период: ${dates}. Изменить даты`) : say('Pick dates', 'Выбрать даты')}
          className={segment(custom || picking, 'col-span-2 min-w-0 justify-center !px-1 sm:!px-3.5')}
        >
          <Icon name="calendar-blank" size={15} />
          {custom && dates ? dates : say('Dates', 'Даты')}
        </button>
      </div>

      {picking && range && (
        <RangePanel
          id={panelId}
          from={range.from}
          to={range.to}
          today={range.today}
          onApply={(from, to) => { pick({ kind: 'custom', from, to }); datesButton.current?.focus() }}
          onClose={() => { setPicking(false); datesButton.current?.focus() }}
        />
      )}
    </div>
  )
}
