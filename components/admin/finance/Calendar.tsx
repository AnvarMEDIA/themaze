'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { formatMoney } from '@/lib/finance/money'
import { monthGrid, shiftMonth, currentMonth } from '@/lib/finance/calendar'
import type { CalendarDeadline, CalendarSchedule, MonthLedger } from '@/lib/finance/calendar'
import { booksOf } from '@/lib/finance/books'
import { todayStudio } from '@/lib/finance/date'
import { Button, IconButton, Icon, Panel, TILE, TILES, Triangle, cx, button, dot } from '../ui'
import { useFinanceLang } from './lang'
import { Tile } from './Tile'
import { FIN_COLORS } from './tokens'
import { useBooks } from './useBooks'

const WEEKDAY_KEYS = ['cal.mon', 'cal.tue', 'cal.wed', 'cal.thu', 'cal.fri', 'cal.sat', 'cal.sun']

/**
 * A month on a grid, and beside it the month's totals and the chosen day.
 *
 * Each day carries its own bar pair rather than a single net figure: a day
 * that took 10M and spent 9M is a busy day, and a net of 1M would hide that.
 * Markers show what is *planned* — project deadlines and scheduled payments —
 * alongside what actually happened, which is the whole point of looking at a
 * month on a grid instead of in a list.
 */
export function Calendar({
  ledger, month, onMonthChange,
}: {
  /** Null while this month is still on its way. */
  ledger: MonthLedger | null
  month: string
  onMonthChange: (month: string) => void
}) {
  const { t, locale, month: monthName } = useFinanceLang()
  const books = useBooks()
  const [selected, setSelected] = useState<string | null>(null)
  const today = todayStudio()
  const thisMonth = currentMonth()

  const cells = useMemo(() => monthGrid(month), [month])

  // Index the month's data by day so each cell is a map lookup, not a scan.
  const byDay = useMemo(
    () => new Map((ledger?.days ?? []).map((d) => [d.date, d])),
    [ledger],
  )
  const deadlinesByDay = useMemo(() => {
    const m = new Map<string, CalendarDeadline[]>()
    for (const d of ledger?.deadlines ?? []) m.set(d.date, [...(m.get(d.date) ?? []), d])
    return m
  }, [ledger])
  const scheduleByDay = useMemo(() => {
    const m = new Map<string, CalendarSchedule[]>()
    for (const s of ledger?.schedule ?? []) m.set(s.date, [...(m.get(s.date) ?? []), s])
    return m
  }, [ledger])

  // A shared scale across the month, so bar heights are comparable day to day.
  const peak = useMemo(
    () => Math.max(1, ...(ledger?.days ?? []).flatMap((d) => [d.income, d.expense])),
    [ledger],
  )

  const cur = ledger?.baseCurrency ?? 'UZS'
  const compact = (v: number | undefined) => (v === undefined ? '…' : formatMoney(v, cur, { compact: true, locale }))
  const dayName = (iso: string) => new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`))

  const title = `${monthName(Number(month.slice(5, 7)) - 1)} ${month.slice(0, 4)}`

  const dayTxns = useMemo(
    () => (selected ? (ledger?.transactions ?? []).filter((x) => x.date.slice(0, 10) === selected) : []),
    [selected, ledger],
  )

  // The books end where another year's begin.
  const canGo = (by: number) => booksOf(`${shiftMonth(month, by)}-01`).year === books.year
  const go = (by: number) => { onMonthChange(shiftMonth(month, by)); setSelected(null) }

  return (
    <div className="grid gap-2 lg:grid-cols-12 lg:items-start">
      <Panel glow flush className="p-1 pb-4 lg:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 pb-3 pt-2 sm:px-4 sm:pt-3">
          <h2 className="text-[20px] font-light leading-tight tracking-[-0.01em] tabular-nums text-adm-ink">{title}</h2>
          <div className="-mr-2 flex items-center">
            {!books.archived && month !== thisMonth && (
              <Button look="calm" onClick={() => { onMonthChange(thisMonth); setSelected(null) }} className="mr-1 text-[13px]">{t('cal.today')}</Button>
            )}
            <IconButton icon="caret-left" label={t('cal.prev')} onClick={() => go(-1)} disabled={!canGo(-1)} />
            <IconButton icon="caret-right" label={t('cal.next')} onClick={() => go(1)} disabled={!canGo(1)} />
          </div>
        </div>

        <div className={`${TILES} mb-1 grid-cols-7`}>
          {WEEKDAY_KEYS.map((k) => <span key={k} className="py-1 text-center text-[12px] text-adm-dim">{t(k)}</span>)}
        </div>

        <div className={`${TILES} grid-cols-7 transition-opacity duration-150 ease-out ${ledger ? '' : 'opacity-50'}`}>
          {cells.map((cell) => {
            const day = byDay.get(cell.date)
            const deadlines = deadlinesByDay.get(cell.date) ?? []
            const scheduled = scheduleByDay.get(cell.date) ?? []
            const isToday = cell.date === today
            const isSelected = selected === cell.date
            const hasAnything = !!day || deadlines.length > 0 || scheduled.length > 0
            const bar = (v: number, color: string) => (
              <span
                className="w-[7px] rounded-full"
                style={{ height: `${Math.max((v / peak) * 100, v > 0 ? 12 : 0)}%`, background: color }}
              />
            )

            return (
              <button
                key={cell.date}
                type="button"
                onClick={() => setSelected(isSelected ? null : cell.date)}
                aria-pressed={isSelected}
                aria-current={isToday ? 'date' : undefined}
                // What the bars and the dots say, in words.
                aria-label={[
                  dayName(cell.date),
                  day && day.income > 0 && `${t('cal.legendIn')}: ${compact(day.income)}`,
                  day && day.expense > 0 && `${t('cal.legendOut')}: ${compact(day.expense)}`,
                  deadlines.length > 0 && t('cal.legendDeadline'),
                  scheduled.length > 0 && t('cal.legendScheduled'),
                ].filter(Boolean).join('. ')}
                className={cx(
                  'relative flex h-[66px] flex-col rounded-adm-sm p-2 text-left transition-[background-color,box-shadow,transform] duration-150 ease-out active:scale-[0.97] sm:h-[92px] sm:rounded-adm sm:p-2.5',
                  isSelected ? 'bg-adm-pill shadow-[inset_0_0_0_1.5px_rgb(var(--a-ink))]'
                    : hasAnything ? 'bg-adm-card hover:bg-adm-pill'
                      : 'bg-adm-ink/[0.035] hover:bg-adm-ink/[0.07]',
                  !cell.inMonth && 'opacity-40',
                )}
              >
                <span className={cx(
                  'text-[13px] leading-none tabular-nums',
                  isToday ? '-m-1 self-start rounded-full bg-adm-red px-1.5 py-1 font-medium text-adm-on-red' : hasAnything ? 'text-adm-ink' : 'text-adm-dim',
                )}>
                  {Number(cell.date.slice(8, 10))}
                </span>

                {/* Day bars: income left, expense right, same order everywhere. */}
                {day && <span className="mt-1.5 flex min-h-0 flex-1 items-end gap-[3px]">{bar(day.income, FIN_COLORS.income)}{bar(day.expense, FIN_COLORS.expense)}</span>}

                {/* Planned things, as dots in the corner. */}
                {(deadlines.length > 0 || scheduled.length > 0) && (
                  <span className="absolute right-2 top-2 flex items-center gap-[3px] sm:right-2.5 sm:top-3">
                    {deadlines.length > 0 && <span className="h-2 w-2 rounded-full" style={dot('yellow')} />}
                    {scheduled.length > 0 && <span className="h-2 w-2 rounded-full" style={dot('blue')} />}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-3 pt-4 text-[12px] text-adm-soft sm:px-4">
          <Key color={dot('green')} label={t('cal.legendIn')} />
          <Key color={dot('red')} label={t('cal.legendOut')} />
          <Key color={dot('yellow')} round label={t('cal.legendDeadline')} />
          <Key color={dot('blue')} round label={t('cal.legendScheduled')} />
        </div>
      </Panel>

      <div className="grid gap-2 lg:sticky lg:top-[120px] lg:col-span-4">
        <Panel flush className="p-1">
          <div className={`${TILES} grid-cols-2`}>
            <Tile label={t('cal.in')} value={compact(ledger?.income)} accent={FIN_COLORS.income} />
            <Tile label={t('cal.out')} value={compact(ledger?.expense)} accent={FIN_COLORS.expense} />
            <Tile label={t('cal.net')} value={compact(ledger?.net)} accent={FIN_COLORS.net} className="col-span-2" />
          </div>
        </Panel>
        {!selected ? (
          <p className="rounded-adm-lg bg-adm-panel px-4 py-3.5 text-[13px] text-adm-dim sm:px-5">{t('cal.selectHint')}</p>
        ) : (
          <DayPanel
            name={dayName(selected)}
            transactions={dayTxns}
            deadlines={deadlinesByDay.get(selected) ?? []}
            scheduled={scheduleByDay.get(selected) ?? []}
            names={ledger?.names ?? EMPTY_NAMES}
            onClose={() => setSelected(null)}
          />
        )}
      </div>
    </div>
  )
}

const EMPTY_NAMES: MonthLedger['names'] = { projects: {}, clients: {} }

function DayPanel({
  name, transactions, deadlines, scheduled, names, onClose,
}: {
  name: string
  transactions: MonthLedger['transactions']
  deadlines: MonthLedger['deadlines']
  scheduled: MonthLedger['schedule']
  names: MonthLedger['names']
  onClose: () => void
}) {
  const { t, locale } = useFinanceLang()
  const { href } = useBooks()
  const empty = transactions.length === 0 && deadlines.length === 0 && scheduled.length === 0
  const amount = (type: 'income' | 'expense', text: string) => (
    <span className={`ml-auto shrink-0 whitespace-nowrap text-[13px] leading-5 tabular-nums ${type === 'income' ? 'text-adm-green-ink' : 'text-adm-red-ink'}`}>
      {type === 'income' ? '+' : '−'}{text}
    </span>
  )

  return (
    <Panel flush className="fin-fade p-1 pb-2">
      <div className="flex items-center justify-between gap-3 pb-2 pl-3 sm:pl-4">
        <h3 className="text-[16px] font-light text-adm-ink first-letter:uppercase">{name}</h3>
        <IconButton icon="x" label={t('cal.close')} onClick={onClose} />
      </div>

      {empty && <p className="px-3 pb-3 text-[13px] text-adm-dim sm:px-4">{t('cal.nothingDay')}</p>}

      <div className="space-y-3">
        {deadlines.length > 0 && (
          <Group name={t('cal.deadlines')}>
            {deadlines.map((d) => (
              <Row key={d.projectId} mark={<span className="h-2 w-2 rounded-full" style={dot('yellow')} />}>
                <span className="min-w-0">
                  <span className="block text-[14px] leading-5 text-adm-ink">{d.title}</span>
                  {d.client && <span className="block truncate text-[12px] text-adm-dim">{d.client}</span>}
                  {d.outstanding > 0 && (
                    <span className="block text-[12px] tabular-nums text-adm-yellow-ink">{t('cal.owed', { v: formatMoney(d.outstanding, d.currency, { locale }) })}</span>
                  )}
                </span>
              </Row>
            ))}
          </Group>
        )}

        {scheduled.length > 0 && (
          <Group name={t('cal.scheduled')}>
            {scheduled.map((s, i) => (
              <Row key={`${s.recurringId}-${i}`} mark={<span className="h-2 w-2 rounded-full" style={dot('blue')} />}>
                <span className="min-w-0">
                  <span className="block text-[14px] leading-5 text-adm-ink">{s.title}</span>
                  <Attribution projectId={s.projectId} clientId={s.clientId} names={names} />
                  {/* These are plans, not entries — say so, or the day looks paid. */}
                  <span className="block text-[12px] text-adm-dim">{t('cal.notRecorded')}</span>
                </span>
                {amount(s.type, formatMoney(s.amount, s.currency, { locale }))}
              </Row>
            ))}
          </Group>
        )}

        {transactions.length > 0 && (
          <Group name={t('cal.transactions')}>
            {transactions.map((tx) => (
              <Row key={tx.id} mark={<Triangle up={tx.type === 'income'} />}>
                <span className="min-w-0">
                  <span className="block text-[14px] leading-5 text-adm-ink">
                    {tx.category || (tx.type === 'income' ? t('txn.payment') : t('txn.expense'))}
                  </span>
                  {/* Which project the money was for. Two payments on one day are
                      routinely both "Prepayment"; without this they are the same
                      row twice. */}
                  <Attribution projectId={tx.projectId} clientId={tx.clientId} names={names} />
                </span>
                {amount(tx.type, formatMoney(tx.amount, tx.currency, { locale }))}
              </Row>
            ))}
            <Link href={href('/transactions')} className={button('quiet', 'w-full justify-between text-[13px]')}>
              {t('cal.openLedger')}<Icon name="arrow-up-right" size={14} />
            </Link>
          </Group>
        )}
      </div>
    </Panel>
  )
}

function Group({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="px-3 pb-1.5 text-[12px] text-adm-dim sm:px-4">{name}</p>
      <div className={TILES}>{children}</div>
    </div>
  )
}

function Row({ mark, children }: { mark: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className={`${TILE} flex items-start gap-3 px-4 py-3`}>
      <span aria-hidden="true" className="flex h-5 w-3 shrink-0 items-center justify-center">{mark}</span>
      {children}
    </div>
  )
}

/**
 * What a payment was for: its project, and the client behind it.
 *
 * The client is dropped when a project is named — the project already implies
 * it, and repeating both crowds the row without adding anything. It is shown
 * on its own when a payment has no project (a retainer, a refund).
 */
function Attribution({
  projectId, clientId, names,
}: {
  projectId: string | null
  clientId: string | null
  names: MonthLedger['names']
}) {
  const project = projectId ? names.projects[projectId] : ''
  const client = clientId ? names.clients[clientId] : ''
  const label = project || client
  if (!label) return null
  return <span className="block text-[12px] leading-snug text-adm-dim">{label}</span>
}

function Key({ color, label, round = false }: { color: React.CSSProperties; label: string; round?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={round ? 'h-2 w-2 rounded-full' : 'h-3 w-[6px] rounded-full'} style={color} />
      {label}
    </span>
  )
}
