'use client'

import { useState } from 'react'
import toast from 'react-hot-toast'
import type { RateProblem, RateReview } from '@/lib/finance/fxReview'
import { formatMoney } from '@/lib/finance/money'
import { unlockHref } from './access'
import { Button, Icon, Panel, PanelHead, TILE, TILES } from '../ui'
import { useFinanceLang } from './lang'

const refOf = (p: RateProblem) => `${p.ledger}:${p.id}`

/**
 * Rows that carry another day's exchange rate: shown first, corrected only
 * when asked. Changing what last month added up to is the owner's decision,
 * so nothing here happens by itself.
 */
export function FxReview() {
  const { t, locale } = useFinanceLang()
  const [review, setReview] = useState<RateReview | null>(null)
  const [ticked, setTicked] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState<'checking' | 'fixing' | null>(null)

  const check = async () => {
    setBusy('checking')
    try {
      const res = await fetch('/api/finance/fx/review', { cache: 'no-store' })
      if (res.status === 401) { window.location.href = unlockHref(); return }
      if (!res.ok) throw new Error(String(res.status))
      const found = (await res.json()) as RateReview
      setReview(found)
      // A rate from the settings may be there on purpose: only the owner can say.
      setTicked(new Set(found.problems.filter((p) => p.reason === 'stale').map(refOf)))
    } catch {
      toast.error(t('fx.review.fail'))
    } finally {
      setBusy(null)
    }
  }

  const fix = async () => {
    setBusy('fixing')
    try {
      const res = await fetch('/api/finance/fx/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rows: [...ticked] }),
      })
      if (res.status === 401) { window.location.href = unlockHref(); return }
      if (!res.ok) throw new Error(String(res.status))
      const { corrected, missed } = (await res.json()) as { corrected: number; missed: number }
      toast.success(t('fx.review.fixed', { n: corrected }))
      if (missed > 0) toast(t('fx.review.missed', { n: missed }))
    } catch {
      toast.error(t('fx.review.fail'))
      return
    } finally {
      setBusy(null)
    }
    await check()
  }

  const toggle = (ref: string) => setTicked((cur) => {
    const next = new Set(cur)
    if (!next.delete(ref)) next.add(ref)
    return next
  })

  const base = review?.baseCurrency ?? 'UZS'
  const money = (v: number) => formatMoney(v, base, { locale })
  const rate = (v: number) => new Intl.NumberFormat(locale, { maximumSignificantDigits: 7 }).format(v)
  const day = (d: string) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${d}T00:00:00Z`))
  const chosen = review?.problems.filter((p) => ticked.has(refOf(p))) ?? []

  return (
    <Panel>
      <PanelHead title={t('fx.review.title')} />
      <p className="mt-2 text-[13px] leading-relaxed text-adm-dim">{t('fx.review.body')}</p>

      <div aria-live="polite" className="text-[13px] leading-snug">
        {review && review.problems.length === 0 && <p className="mt-4 text-adm-green-ink">{t('fx.review.clean', { n: review.checked })}</p>}
        {review && review.unanswered > 0 && <p className="mt-3 text-adm-yellow-ink">{t('fx.review.unanswered', { n: review.unanswered })}</p>}
        {review && review.remaining > 0 && <p className="mt-3 text-adm-yellow-ink">{t('fx.review.remaining', { n: review.remaining })}</p>}
      </div>

      {review && review.problems.length > 0 && (
        <>
          <p className="mt-4 text-[14px] text-adm-yellow-ink">{t('fx.review.found', { n: review.problems.length })}</p>
          {review.problems.some((p) => p.reason === 'settings') && <p className="mt-1 text-[12px] leading-snug text-adm-dim">{t('fx.review.manualHint')}</p>}
          <ul className={`${TILES} mt-3 max-h-[420px] overflow-y-auto rounded-adm`}>
            {review.problems.map((p) => {
              const ref = refOf(p)
              return (
                <li key={ref} className={TILE}>
                  <label className="flex cursor-pointer items-start gap-3 px-4 py-3">
                    <input type="checkbox" checked={ticked.has(ref)} onChange={() => toggle(ref)} disabled={busy !== null} className="mt-0.5 h-5 w-5 shrink-0 accent-adm-red" />
                    <span className="min-w-0 flex-1 text-[12px] leading-relaxed tabular-nums text-adm-dim">
                      <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                        <span className="text-[14px] text-adm-ink">{formatMoney(p.amount, p.currency, { locale })}</span>
                        <span>{day(p.date)} · {p.ledger === 'mfc' ? 'MFC' : 'Finance'}</span>
                      </span>
                      {p.label && <span className="block truncate text-[13px] text-adm-soft">{p.label}</span>}
                      <span className="flex flex-wrap items-center gap-x-1.5">
                        {rate(p.was.rate)} ({p.reason === 'stale' ? day(p.was.date) : t('fx.review.manual')})
                        <Icon name="arrow-right" size={12} /><span className="text-adm-ink">{rate(p.now.rate)}</span>
                      </span>
                      <span className="flex flex-wrap items-center gap-x-1.5">
                        {money(p.was.value)}<Icon name="arrow-right" size={12} /><span className="text-adm-ink">{money(p.now.value)}</span>
                      </span>
                    </span>
                  </label>
                </li>
              )
            })}
          </ul>
          {chosen.length > 0 && (
            <p className="mt-3 text-[13px] tabular-nums text-adm-soft">
              {t('fx.review.sum', {
                was: money(chosen.reduce((s, p) => s + p.was.value, 0)),
                now: money(chosen.reduce((s, p) => s + p.now.value, 0)),
              })}
            </p>
          )}
          <p className="mt-1 text-[12px] leading-snug text-adm-dim">{t('fx.review.copy')}</p>
        </>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        {review && review.problems.length > 0 && (
          <Button onClick={fix} disabled={busy !== null || chosen.length === 0}>{busy === 'fixing' ? t('fx.review.fixing') : t('fx.review.fix', { n: chosen.length })}</Button>
        )}
        <Button look="calm" onClick={check} disabled={busy !== null}>{busy === 'checking' ? t('fx.review.running') : t('fx.review.run')}</Button>
      </div>
    </Panel>
  )
}
