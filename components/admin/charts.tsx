'use client'

import { useId, type ReactNode } from 'react'
import { tone, type AdminColor } from '@/lib/admin/theme'
import { cx, Icon, type IconName } from './ui'

/** The charts of the admin: an arc, lines over a year, and steps. */

/* ── an arc ─────────────────────────────────────────────────────────────── */

const SWEEP = 236 // degrees; it opens downwards
const at = (r: number, part: number): [number, number] => {
  const a = ((180 + (SWEEP - 180) / 2 - part * SWEEP) * Math.PI) / 180
  return [160 + r * Math.cos(a), 150 - r * Math.sin(a)]
}
const arc = (r: number, from: number, to: number) => {
  const [x0, y0] = at(r, from), [x1, y1] = at(r, to)
  return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${(to - from) * SWEEP > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`
}

/**
 * Where one share stands on its scale. The steps before it get darker, the one
 * it is in is lit, and a white knob marks the place. The figure in the middle
 * is the page's own: the arc never is the only thing that says it.
 */
export function Gauge({ part, steps, format, lit = 'green', label, children }: {
  /** 0–1; what is outside is held at the end. Null where there is no share to show. */
  part: number | null
  /** Where the steps end, rising, the last one 1. */
  steps: readonly number[]
  /** What is written at the edge of a step. */
  format: (part: number) => string
  lit?: AdminColor
  /** The whole of it in words. */
  label: string
  children: ReactNode
}) {
  const p = Math.min(Math.max(part ?? 0, 0), 1)
  const edges = [0, ...steps]
  const now = Math.max(0, steps.findIndex((s) => p <= s))
  const grey = ['step1', 'step2', 'step3', 'step4'] as const
  const gap = 0.012
  const [kx, ky] = at(118, p)
  return (
    <div className="relative mx-auto w-full max-w-[392px]">
      <svg viewBox="0 0 320 226" role="img" aria-label={label} className="block w-full overflow-visible">
        {steps.map((to, i) => (
          <path
            key={to}
            d={arc(118, edges[i] + (i ? gap : 0), to - (i < steps.length - 1 ? gap : 0))}
            fill="none" strokeWidth={9} strokeLinecap="round"
            stroke={tone(part === null ? 'step1' : i === now ? lit : i < now ? grey[Math.min(3, i + 4 - now)] : 'step1')}
          />
        ))}
        {edges.map((e) => {
          const [x, y] = at(e === 0 || e === 1 ? 118 : 139, e)
          const end = e === 0 || e === 1
          return (
            <text key={e} x={end ? x + (e ? 4 : -4) : x} y={end ? y + 22 : y + 4} textAnchor={end ? 'middle' : x > 168 ? 'start' : x < 152 ? 'end' : 'middle'} fontSize={12} fill={tone('dim')}>
              {format(e)}
            </text>
          )
        })}
        {part !== null && <circle cx={kx} cy={ky} r={9.5} fill="#fff" stroke={tone('shade', 0.16)} strokeWidth={1} />}
      </svg>
      <div className="absolute inset-x-[19%] bottom-[9%] top-[22%] flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  )
}

/* ── lines over time ────────────────────────────────────────────────────── */

export interface LineSeries { name: string; color: AdminColor; values: number[]; /** Written before the amount in the pill. */ sign?: (v: number) => string }
export interface Pin { at: number; icon: IconName; title: string }

/** A round step for the axis: 1, 2, 2.5 or 5 of some power of ten. */
function niceStep(span: number): number {
  const raw = span / 4, pow = 10 ** Math.floor(Math.log10(raw || 1))
  return ([1, 2, 2.5, 5, 10].find((n) => n * pow >= raw) ?? 10) * pow
}

/** Straight lines with the corners taken off. */
export function smooth(pts: [number, number][]): string {
  if (pts.length < 2) return ''
  let d = `M${pts[0][0]} ${pts[0][1]}`
  for (let i = 1; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i - 1], [x, y] = pts[i], [x1, y1] = pts[i + 1], k = 0.14
    d += `L${(x + (x0 - x) * k).toFixed(3)} ${(y + (y0 - y) * k).toFixed(3)}Q${x} ${y} ${(x + (x1 - x) * k).toFixed(3)} ${(y + (y1 - y) * k).toFixed(3)}`
  }
  return d + `L${pts[pts.length - 1].join(' ')}`
}

const PILL = 20 // px between the middles of two pills that would touch
const PLOT = 232 // px

/**
 * Several amounts month by month on one scale. What has not come yet is
 * hatched, the lines stop at the last month there is, and a pill there says
 * what each came to. Below them the year as a strip: pins mark the months
 * something happened in or is due.
 *
 * Every month is a button over its whole height, so a finger does not have to
 * find the line; the page says what one tells when it is looked at or picked.
 */
export function LineChart({ labels, series, last, expected = false, picked, shown, onPick, onLook, nameOf, axis, pins = [], aside }: {
  labels: string[]
  series: LineSeries[]
  /** The last point there is; after it is the future. */
  last: number
  /** All of it is a forecast: hatched, and the lines go on over the hatching. */
  expected?: boolean
  picked: number
  /** The one under the pointer, or the picked one. */
  shown: number
  onPick: (i: number) => void
  onLook: (i: number | null) => void
  /** What a month says to a screen reader. */
  nameOf: (i: number) => string
  /** An amount, short. */
  axis: (v: number) => string
  pins?: Pin[]
  /** A card in the hatched part, where there is room for it. */
  aside?: ReactNode
}) {
  const hatch = useId().replace(/:/g, '')
  const n = labels.length
  const real = series.flatMap((s) => s.values.slice(0, last + 1))
  const hi = Math.max(0, ...real), lo = Math.min(0, ...real)
  const step = niceStep(hi - lo || 1)
  const bottom = Math.floor(lo / step) * step, top = Math.max(Math.ceil(hi / step) * step, bottom + step)
  const ticks = Array.from({ length: Math.round((top - bottom) / step) + 1 }, (_, i) => top - i * step)
  const X = (i: number) => ((i + 0.5) / n) * 100
  const Y = (v: number) => ((top - v) / (top - bottom)) * 100
  const at = Math.min(shown, last)
  const empty = real.every((v) => v === 0)

  // Pills in the order of their amounts, pushed apart where they would touch.
  const pills = series.map((s, i) => ({ s, i, y: (Y(s.values[at] ?? 0) / 100) * PLOT })).sort((a, b) => a.y - b.y || a.i - b.i)
  for (let i = 1; i < pills.length; i++) pills[i].y = Math.max(pills[i].y, pills[i - 1].y + PILL)
  const over = Math.max(0, (pills[pills.length - 1]?.y ?? 0) - PLOT)
  for (let i = pills.length - 1; i >= 0; i--) pills[i].y = Math.min(pills[i].y - (i === pills.length - 1 ? over : 0), i < pills.length - 1 ? pills[i + 1].y - PILL : Infinity)

  return (
    <div className="flex gap-3">
      <div className="relative min-w-0 flex-1" onMouseLeave={() => onLook(null)}>
        <div className="relative" style={{ height: PLOT }}>
          <svg className="absolute inset-0 h-full w-full" aria-hidden="true">
            <defs>
              <pattern id={hatch} width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(38)">
                <line x1="0" y1="0" x2="0" y2="9" stroke={tone('ink', 0.1)} strokeWidth="1.6" />
              </pattern>
            </defs>
            {(expected || last < n - 1) && <rect x={expected ? 0 : `${((last + 1) / n) * 100}%`} width={expected ? '100%' : `${((n - 1 - last) / n) * 100}%`} height="100%" fill={`url(#${hatch})`} />}
            {[0, 3, 6, 9].map((i) => i < n && <line key={i} x1={`${(i / n) * 100}%`} x2={`${(i / n) * 100}%`} y1="0" y2="100%" stroke={tone('ink', 0.08)} />)}
            {bottom < 0 && <line x1="0" x2="100%" y1={`${Y(0)}%`} y2={`${Y(0)}%`} stroke={tone('ink', 0.16)} />}
            <line x1={`${X(shown)}%`} x2={`${X(shown)}%`} y1="0" y2="100%" stroke={tone('ink', 0.3)} strokeDasharray="2 4" />
          </svg>
          {!empty && (
            <svg className="absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              {series.map((s) => (
                <path key={s.name} d={smooth(s.values.slice(0, last + 1).map((v, i) => [X(i), Y(v)]))} fill="none" stroke={tone(s.color)} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              ))}
            </svg>
          )}

          {/* Where the lines are read: a ring on each, and the amounts beside. */}
          {shown <= last && !empty && series.map((s) => (
            <span
              key={s.name}
              aria-hidden="true"
              className="pointer-events-none absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 bg-adm-panel"
              style={{ left: `${X(at)}%`, top: `${Y(s.values[at] ?? 0)}%`, borderColor: tone(s.color) }}
            />
          ))}
          {shown <= last && !empty && pills.map(({ s, y }) => (
            <span
              key={s.name}
              aria-hidden="true"
              className={cx('pointer-events-none absolute z-10 -translate-y-1/2 whitespace-nowrap rounded-full px-2 py-[3px] text-[11px] font-medium leading-none tabular-nums text-adm-on-red', X(at) > 72 ? '-translate-x-[calc(100%+6px)]' : 'translate-x-1.5')}
              style={{ left: `${X(at)}%`, top: y, background: tone(s.color) }}
            >
              {s.sign?.(s.values[at] ?? 0)}{axis(Math.abs(s.values[at] ?? 0))}
            </span>
          ))}

          <div className="absolute inset-0 flex">
            {labels.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => onPick(i)}
                onMouseEnter={() => onLook(i)}
                onFocus={() => onLook(i)}
                onBlur={() => onLook(null)}
                aria-pressed={i === picked}
                aria-label={nameOf(i)}
                className="min-w-0 flex-1 rounded-[10px] transition-colors duration-150 hover:bg-adm-ink/[0.03]"
              />
            ))}
          </div>
          {aside && <div className="z-20 max-lg:hidden absolute inset-y-0 right-0 flex items-start justify-center pt-3" style={{ left: `${((last + 1) / n) * 100}%` }}>{aside}</div>}
        </div>

        <div className="relative mt-3 flex gap-[3px] pt-11" aria-hidden="true">
          {pins.map((p, i) => (
            <span key={i} title={p.title} className={cx('absolute top-0 flex -translate-x-1/2 flex-col items-center', p.at > last && 'opacity-60')} style={{ left: `${X(p.at)}%` }}>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-adm-step2 text-adm-ink"><Icon name={p.icon} size={14} /></span>
              <span className="h-3 w-px bg-adm-step2" />
            </span>
          ))}
          {labels.map((_, i) => (
            <span key={i} className={cx('h-[7px] min-w-0 flex-1 rounded-full transition-colors duration-150', i === shown ? 'bg-adm-ink' : i <= last ? 'bg-adm-step2' : 'bg-adm-step1')} />
          ))}
        </div>
        <div className="mt-2.5 flex" aria-hidden="true">
          {labels.map((l, i) => (
            <span key={i} className={cx('min-w-0 flex-1 text-center text-[11px] tracking-tight transition-colors duration-150 sm:text-[12px]', i === shown ? 'text-adm-ink' : 'text-adm-dim')}>{l}</span>
          ))}
        </div>
      </div>
      <div className="relative w-[46px] shrink-0 text-right text-[11px] tabular-nums text-adm-dim max-sm:hidden" style={{ height: PLOT }} aria-hidden="true">
        {!empty && ticks.map((v) => <span key={v} className="absolute right-0 -translate-y-1/2 whitespace-nowrap" style={{ top: `${Y(v)}%` }}>{axis(v)}</span>)}
      </div>
    </div>
  )
}

/** What the lines are, with the amounts of one month. */
export function LineLegend({ items }: { items: { name: string; value: string; color: AdminColor }[] }) {
  return (
    <dl className="flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:gap-x-6">
      {items.map((f) => (
        <div key={f.name} className="flex items-baseline justify-between gap-2">
          <dt className="inline-flex items-center gap-2 text-[13px] text-adm-soft">
            <span className="h-2 w-2 shrink-0 rounded-full border-[1.5px]" style={{ borderColor: tone(f.color) }} />
            {f.name}
          </dt>
          <dd className="text-[13px] tabular-nums text-adm-ink">{f.value}</dd>
        </div>
      ))}
    </dl>
  )
}
