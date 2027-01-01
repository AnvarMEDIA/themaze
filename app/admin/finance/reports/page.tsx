'use client'

import { tone } from '@/lib/admin/theme'
import { useState } from 'react'
import { formatMoney } from '@/lib/finance/money'
import type { ProfitabilityReport } from '@/lib/finance/types'
import { Blank, Empty, Icon, Notice, PAGE, PageTitle, Panel, TABLE, TILE, TILES, button } from '@/components/admin/ui'
import { useFinanceLang } from '@/components/admin/finance/lang'
import { PeriodPicker, periodQuery } from '@/components/admin/finance/PeriodPicker'
import { FIN_COLORS } from '@/components/admin/finance/tokens'
import { Forecast } from '@/components/admin/finance/Forecast'
import { Spending } from '@/components/admin/finance/Spending'
import { Tile } from '@/components/admin/finance/Tile'
import { useBooks } from '@/components/admin/finance/useBooks'
import { useLoad } from '@/components/admin/finance/useLoad'
import { usePeriod } from '@/components/admin/finance/usePeriod'
import { LoadError } from '@/components/admin/finance/LoadError'
import { DownloadLink } from '@/components/admin/finance/DownloadLink'

export default function ReportsPage() {
  const { t, locale, tStatus } = useFinanceLang()
  const books = useBooks()
  const [rep, setRep] = useState<ProfitabilityReport | null>(null)
  // The dashboard's period: see usePeriod.
  const [period, changePeriod] = usePeriod(books)

  const { state, load } = useLoad<[ProfitabilityReport]>(
    period && [books.api(`/profitability?${periodQuery(period)}`)], setRep,
  )

  if (state === 'failed') return <LoadError page onRetry={load} />
  if (state === 'loading' || !rep || !period) {
    return (
      <div className={PAGE}>
        <div className="mb-6 h-9 w-56 rounded-adm-sm bg-adm-ink/[0.06] motion-safe:animate-pulse" />
        <Blank className="mb-2 h-32" />
        <Blank className="h-72" />
      </div>
    )
  }

  const cur = rep.baseCurrency
  const money = (v: number) => formatMoney(v, cur, { locale })
  const compact = (v: number) => formatMoney(v, cur, { compact: true, locale })
  const rows = rep.projects

  return (
    <div className={PAGE}>
      <PageTitle title={t('rep.title')} hint={t('rep.subtitle', { currency: cur })} />

      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <PeriodPicker value={period} onChange={changePeriod} books={books} />
        <DownloadLink href={books.api(`/profitability/export?${periodQuery(period)}`)} className={button('pill')}>
          <Icon name="download-simple" size={15} />{t('rep.export')}
        </DownloadLink>
      </div>

      {rep.unratedCurrencies?.length > 0 && <Notice>{t('dash.unrated', { list: rep.unratedCurrencies.join(', ') })}</Notice>}

      {/* Bottom line first — the number an accountant opens this page for.
          The "other income" tile appears only when there is any, so the row
          stays four across in the common case. */}
      <Panel flush className="mb-2 p-1">
        <div className={`${TILES} grid-cols-2 ${rep.totals.otherIncome > 0 ? 'lg:grid-cols-5' : 'lg:grid-cols-4'}`}>
          <Tile label={t('rep.totalReceived')} value={compact(rep.totals.received)} accent={tone('green')} />
          {rep.totals.otherIncome > 0 && (
            <Tile
              label={t('rep.otherIncome')} value={compact(rep.totals.otherIncome)} accent={tone('green')}
              hint={t('rep.otherIncomeHint')}
            />
          )}
          <Tile label={t('rep.totalCost')} value={compact(rep.totals.directCost)} accent={FIN_COLORS.expense} />
          <Tile
            label={t('rep.overhead')} value={compact(rep.totals.overhead)} accent={tone('yellow')}
            hint={t('rep.overheadHint')}
          />
          <Tile
            className={`adm-glow-${rep.totals.netProfit >= 0 ? 'green' : 'red'} ${rep.totals.otherIncome > 0 ? 'max-lg:col-span-2' : ''}`}
            label={t('rep.net')} value={compact(rep.totals.netProfit)}
            accent={tone('blue')}
            hint={t('rep.netHint')}
          />
        </div>
      </Panel>

      <Panel flush className="mb-2 p-1">
        {rows.length === 0 ? <Empty title={t('rep.empty')} hint={t('rep.emptyHint')} /> : (
          // The table scrolls inside its own box; the page never does.
          <div className={`${TILE} overflow-x-auto`}>
            <table className={`${TABLE} sm:min-w-[720px] sm:text-[14px] [&_td:first-child]:pl-4 [&_td:last-child]:pr-4 [&_th:first-child]:pl-4 [&_th:last-child]:pr-4`}>
              <thead>
                <tr>
                  <th>{t('rep.project')}</th>
                  <th className="px-3 text-right">{t('rep.received')}</th>
                  <th className="px-3 text-right">{t('rep.directCost')}</th>
                  <th className="px-3 text-right">{t('rep.profit')}</th>
                  <th className="px-3 text-right">{t('rep.margin')}</th>
                  <th className="pl-3 text-right">{t('rep.outstanding')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id} className="transition-colors duration-150 hover:bg-adm-ink/[0.04]">
                    <td className="py-3">
                      <p className="max-w-[150px] truncate text-[14px] text-adm-ink sm:max-w-[320px]">{p.title}</p>
                      <p className="max-w-[150px] truncate text-[12px] text-adm-dim sm:max-w-[320px]">
                        {p.client || t('dash.unassignedClient')} · {tStatus(p.status)}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-adm-green-ink">{money(p.received)}</td>
                    <td className="px-3 py-3 text-right tabular-nums text-adm-red-ink">
                      {p.directCost > 0 ? money(p.directCost) : <span className="text-adm-dim">—</span>}
                    </td>
                    <td className={`px-3 py-3 text-right tabular-nums ${p.profit >= 0 ? 'text-adm-ink' : 'text-adm-red-ink'}`}>{money(p.profit)}</td>
                    <td className="px-3 py-3 text-right tabular-nums text-adm-soft">
                      {p.margin === null
                        ? <span className="text-adm-dim">{t('rep.noMargin')}</span>
                        : `${Math.round(p.margin * 100)}%`}
                    </td>
                    <td className="py-3 pl-3 text-right tabular-nums text-adm-yellow-ink">
                      {p.outstanding > 0 ? money(p.outstanding) : <span className="text-adm-dim">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-adm-line bg-adm-ink/[0.035] text-adm-ink">
                  <td className="py-3">{t('rep.gross')}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{money(rep.totals.received)}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{money(rep.totals.directCost)}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{money(rep.totals.grossProfit)}</td>
                  <td />
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
        {/* How the numbers are arrived at — an accountant will ask, and guessing
            at an overhead allocation would look authoritative and be wrong. */}
        <p className="max-w-[90ch] px-3 py-3 text-[12px] leading-relaxed text-adm-dim sm:px-4">{t('rep.basis')}</p>
      </Panel>

      <div className="grid gap-2">
        {/* Where the money went — same period as the profit table above. */}
        <Spending period={period} />
        {/* Looking forward. Independent of the period above: a forecast always
            starts from today, whatever window you were reviewing. */}
        {!books.archived && <Forecast />}
      </div>
    </div>
  )
}
