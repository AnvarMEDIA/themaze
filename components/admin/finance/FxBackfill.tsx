'use client'

import { useState } from 'react'
import toast from 'react-hot-toast'
import { send, unlockHref } from './access'
import { Button, Panel, PanelHead, TILE } from '../ui'
import { useFinanceLang } from './lang'
import { useLoad } from './useLoad'
import { LoadError } from './LoadError'

interface Pending {
  total: number
  byCurrency: Record<string, number>
  earliest: string | null
  latest: string | null
  ledgers: { finance: number; mfc: number }
}

/**
 * Settling the exchange rate on rows recorded before rates were locked.
 *
 * Until a row carries the rate from its own day, its value in som is
 * recalculated from today's market every time a report opens — so last year's
 * revenue changes whenever the dollar does. This fetches each row's own
 * published rate and writes it in, after which the figure stops moving.
 */
export function FxBackfill() {
  const { t } = useFinanceLang()
  const [pending, setPending] = useState<Pending | null>(null)
  const [busy, setBusy] = useState(false)

  const { state, load } = useLoad<[Pending]>(['/api/finance/fx/backfill'], setPending)

  const run = async () => {
    setBusy(true)
    try {
      const res = await send('/api/finance/fx/backfill', { method: 'POST' })
      if (res.status === 401) { window.location.href = unlockHref(); return }
      if (!res.ok) { toast.error(t('fx.fail')); return }
      const data = (await res.json()) as { locked: number; unavailableDates: string[]; remaining: number }
      toast.success(t('fx.done', { n: data.locked }))
      // Both are worth saying out loud rather than leaving to be discovered:
      // a date the bank never published, and work still queued behind the cap.
      if (data.unavailableDates.length > 0) toast(t('fx.unavailable', { n: data.unavailableDates.length }))
      if (data.remaining > 0) toast(t('fx.remaining', { n: data.remaining }))
      await load()
    } finally {
      setBusy(false)
    }
  }

  if (state === 'failed') return <LoadError onRetry={load} />
  if (!pending) return null
  const settled = pending.total === 0

  return (
    <Panel>
      <PanelHead title={t('fx.title')} />
      <p className="mt-2 text-[13px] leading-relaxed text-adm-dim">{t('fx.body')}</p>

      {settled ? <p className="mt-4 text-[13px] text-adm-green-ink">{t('fx.allLocked')}</p> : (
        <>
          <div className={`${TILE} adm-glow-yellow mt-4 px-4 py-3`}>
            <p className="text-[14px] text-adm-ink">{t('fx.pending', { n: pending.total })}</p>
            <p className="mt-0.5 text-[12px] tabular-nums text-adm-dim">
              {`Finance ${pending.ledgers.finance} · MFC ${pending.ledgers.mfc} · `}
              {Object.entries(pending.byCurrency).map(([c, n]) => `${c} ${n}`).join(' · ')}
              {pending.earliest && pending.latest && ` · ${t('fx.range', { from: pending.earliest, to: pending.latest })}`}
            </p>
          </div>
          <Button onClick={run} disabled={busy} className="mt-4">{busy ? t('fx.running') : t('fx.run')}</Button>
        </>
      )}
    </Panel>
  )
}
