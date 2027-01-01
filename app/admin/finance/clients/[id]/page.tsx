'use client'

import { tone } from '@/lib/admin/theme'
import { useState } from 'react'
import Link from 'next/link'
import { formatMoney } from '@/lib/finance/money'
import type { ClientSummary } from '@/lib/finance/clientSummary'
import { Blank, HEAD, Icon, Notice, PAGE, PageTitle, Panel, PanelHead, TABLE, TILE, TILES, Triangle, button } from '@/components/admin/ui'
import { MonthlyBars } from '@/components/admin/finance/Charts'
import { useFinanceLang } from '@/components/admin/finance/lang'
import { Tile } from '@/components/admin/finance/Tile'
import { useBooks } from '@/components/admin/finance/useBooks'
import { useLoad } from '@/components/admin/finance/useLoad'
import { LoadError } from '@/components/admin/finance/LoadError'
import { DownloadLink } from '@/components/admin/finance/DownloadLink'

export default function ClientDetailPage({ params }: { params: { id: string } }) {
  const { t, locale, tStatus, tMethod } = useFinanceLang()
  const books = useBooks()
  const [sum, setSum] = useState<ClientSummary | null>(null)
  const { state, load } = useLoad<[ClientSummary]>([books.api(`/clients/${params.id}/summary`)], setSum)

  if (state === 'failed') return <LoadError page onRetry={load} />
  if (state === 'loading') {
    return (
      <div className={PAGE}>
        <div className="mb-6 h-9 w-56 rounded-adm-sm bg-adm-ink/[0.06] motion-safe:animate-pulse" />
        <Blank className="mb-2 h-32" />
        <Blank className="h-64" />
      </div>
    )
  }

  const back = { href: books.href('/clients'), name: t('cd.back') }
  if (!sum) return <div className={PAGE}><PageTitle back={back} title={t('cd.notFound')} /></div>

  const c = sum.client
  const cur = sum.baseCurrency
  const compact = (v: number) => formatMoney(v, cur, { compact: true, locale })

  return (
    <div className={PAGE}>
      <PageTitle
        back={back}
        title={c.company || c.name}
        hint={[c.company && c.name, c.email, c.phone].filter(Boolean).join(' · ')}
        action={
          <DownloadLink href={books.api(`/export?preset=all&clientId=${c.id}`)} className={button('pill')}>
            <Icon name="download-simple" size={15} />{t('cd.statement')}
          </DownloadLink>
        }
      />

      {sum.unratedCurrencies?.length > 0 && <Notice>{t('dash.unrated', { list: sum.unratedCurrencies.join(', ') })}</Notice>}

      <Panel flush className="mb-2 p-1">
        <div className={`${TILES} grid-cols-2 lg:grid-cols-4`}>
          <Tile label={t('cd.billed')} value={compact(sum.totals.billed)} accent={tone('blue')} hint={t('cd.billedHint')} />
          <Tile label={t('cd.received')} value={compact(sum.totals.received)} accent={tone('green')} hint={t('cd.receivedHint')} />
          <Tile
            label={t('cd.outstanding')} value={compact(sum.totals.outstanding)} accent={tone('yellow')}
            hint={sum.totals.overdue > 0 ? t('cd.overdueHint', { v: compact(sum.totals.overdue) }) : t('cd.onTime')}
            hintAlert={sum.totals.overdue > 0}
          />
          <Tile
            label={t('cd.projectsCount')} value={String(sum.totals.projects)}
            hint={t('cd.activeOf', { n: sum.totals.activeProjects })}
          />
          {([['cd.firstPayment', sum.firstPayment], ['cd.lastPayment', sum.lastPayment]] as const).map(([name, day]) => (
            <div key={name} className={`${TILE} flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 px-4 py-3 lg:col-span-2`}>
              <p className="text-[13px] text-adm-soft">{t(name)}</p>
              <p className="text-[14px] tabular-nums text-adm-ink">{day || t('cd.never')}</p>
            </div>
          ))}
        </div>
      </Panel>

      {sum.totals.received > 0 && (
        <Panel glow className="mb-2">
          <PanelHead className="mb-5" title={t('cd.revenue12')} />
          <MonthlyBars data={sum.monthly} currency={cur} />
        </Panel>
      )}

      <div className="grid gap-2 lg:grid-cols-12 lg:items-start">
        {/* Their work */}
        <Panel flush className="p-1 lg:col-span-7">
          <PanelHead className={HEAD} title={t('cd.projects')} />
          {sum.projects.length === 0 ? <p className="pb-10 pt-4 text-center text-[13px] text-adm-dim">{t('cd.noProjects')}</p> : (
            <div className={`${TILE} overflow-x-auto`}>
              <table className={`${TABLE} sm:min-w-[560px] [&_td:first-child]:pl-4 [&_td:last-child]:pr-4 [&_th:first-child]:pl-4 [&_th:last-child]:pr-4`}>
                <thead>
                  <tr>
                    <th>{t('rep.project')}</th>
                    <th className="px-3 text-right">{t('pf.total')}</th>
                    <th className="px-3 text-right">{t('projs.received')}</th>
                    <th className="pl-3 text-right">{t('projs.outstanding')}</th>
                  </tr>
                </thead>
                <tbody>
                  {sum.projects.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3">
                        <p className="max-w-[150px] truncate text-[14px] text-adm-ink sm:max-w-[260px]">{p.title}</p>
                        <p className="max-w-[150px] truncate text-[12px] text-adm-dim sm:max-w-none">
                          {tStatus(p.status)}
                          {p.endDate && ` · ${t('dash.due', { d: p.endDate })}`}
                          {p.overdue && <span className="text-adm-red-ink"> · {t('cd.overdueTag')}</span>}
                        </p>
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-adm-soft">{formatMoney(p.amount, p.currency, { locale })}</td>
                      <td className="px-3 py-3 text-right tabular-nums text-adm-green-ink">{formatMoney(p.received, p.currency, { locale })}</td>
                      <td className={`py-3 pl-3 text-right tabular-nums ${p.outstanding > 0 ? 'text-adm-yellow-ink' : 'text-adm-dim'}`}>
                        {p.outstanding > 0 ? formatMoney(p.outstanding, p.currency, { locale }) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        {/* Their money */}
        <Panel flush className="p-1 lg:col-span-5">
          <PanelHead
            className={HEAD}
            title={t('cd.payments')}
            action={<Link href={books.href('/transactions')} className={button('pill', 'text-[13px]')}>{t('common.viewAll')}</Link>}
          />
          {sum.payments.length === 0 ? <p className="pb-10 pt-4 text-center text-[13px] text-adm-dim">{t('cd.noPayments')}</p> : (
            <div className={TILES}>
              {sum.payments.map((tx) => (
                <div key={tx.id} className={`${TILE} flex items-center gap-3 px-4 py-2.5`}>
                  <Triangle up={tx.type === 'income'} className="mx-1" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] text-adm-ink">
                      {tx.category || (tx.type === 'income' ? t('txn.payment') : t('txn.expense'))}
                    </p>
                    <p className="text-[12px] tabular-nums text-adm-dim">{tx.date} · {tMethod(tx.method)}</p>
                  </div>
                  <span className={`whitespace-nowrap text-[14px] tabular-nums ${tx.type === 'income' ? 'text-adm-green-ink' : 'text-adm-red-ink'}`}>
                    {tx.type === 'income' ? '+' : '−'}{formatMoney(tx.amount, tx.currency, { locale })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </div>
  )
}
