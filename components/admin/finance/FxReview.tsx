'use client'

import { useState } from 'react'
import toast from 'react-hot-toast'
import type { RateProblem, RateReview } from '@/lib/finance/fxReview'
import { formatMoney } from '@/lib/finance/money'
import { unlockHref } from './access'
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
    <div className="rounded-xl bg-[#0D0D0D] border border-[#1E1E1E] p-6">
      <h2 className="text-sm font-semibold text-white">{t('fx.review.title')}</h2>
      <p className="text-[12px] text-[#8A8A8A] mt-1 leading-relaxed">{t('fx.review.body')}</p>

      <div aria-live="polite">
        {review && review.problems.length === 0 && (
          <p className="text-[13px] text-[#8FC748] mt-4">{t('fx.review.clean', { n: review.checked })}</p>
        )}
        {review && review.unanswered > 0 && (
          <p className="text-[12px] text-[#E8D9A0] mt-3">{t('fx.review.unanswered', { n: review.unanswered })}</p>
        )}
        {review && review.remaining > 0 && (
          <p className="text-[12px] text-[#E8D9A0] mt-3">{t('fx.review.remaining', { n: review.remaining })}</p>
        )}
      </div>

      {review && review.problems.length > 0 && (
        <>
          <p className="text-[13px] font-semibold text-[#FFD447] mt-4">{t('fx.review.found', { n: review.problems.length })}</p>
          {review.problems.some((p) => p.reason === 'settings') && (
            <p className="text-[12px] text-[#8A8A8A] mt-1">{t('fx.review.manualHint')}</p>
          )}
          <ul className="mt-3 max-h-[420px] overflow-y-auto rounded-lg border border-[#1E1E1E] divide-y divide-[#1A1A1A]">
            {review.problems.map((p) => {
              const ref = refOf(p)
              return (
                <li key={ref}>
                  <label className="flex items-start gap-3 px-3.5 py-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ticked.has(ref)}
                      onChange={() => toggle(ref)}
                      disabled={busy !== null}
                      className="mt-0.5 w-4 h-4 flex-shrink-0 accent-[#C8FF47]"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                        <span className="text-[13px] text-white tabular-nums">{formatMoney(p.amount, p.currency, { locale })}</span>
                        <span className="text-[11px] text-[#888]">{day(p.date)} · {p.ledger === 'mfc' ? 'MFC' : 'Finance'}</span>
                      </span>
                      {p.label && <span className="block text-[12px] text-[#999] truncate">{p.label}</span>}
                      <span className="block text-[12px] text-[#888] tabular-nums mt-0.5">
                        {rate(p.was.rate)} ({p.reason === 'stale' ? day(p.was.date) : t('fx.review.manual')}) → <span className="text-white">{rate(p.now.rate)}</span>
                      </span>
                      <span className="block text-[12px] text-[#888] tabular-nums">
                        {money(p.was.value)} → <span className="text-white">{money(p.now.value)}</span>
                      </span>
                    </span>
                  </label>
                </li>
              )
            })}
          </ul>
          {chosen.length > 0 && (
            <p className="text-[12px] text-[#999] mt-3 tabular-nums">
              {t('fx.review.sum', {
                was: money(chosen.reduce((s, p) => s + p.was.value, 0)),
                now: money(chosen.reduce((s, p) => s + p.now.value, 0)),
              })}
            </p>
          )}
          <p className="text-[12px] text-[#8A8A8A] mt-1">{t('fx.review.copy')}</p>
        </>
      )}

      <div className="flex flex-wrap items-center gap-3 mt-4">
        {review && review.problems.length > 0 && (
          <button
            type="button"
            onClick={fix}
            disabled={busy !== null || chosen.length === 0}
            className="px-5 py-2.5 rounded-lg bg-[#C8FF47] text-[#0A0A0A] text-sm font-bold hover:bg-[#F0EEE6] transition-colors disabled:opacity-60 active:scale-[0.97]"
          >
            {busy === 'fixing' ? t('fx.review.fixing') : t('fx.review.fix', { n: chosen.length })}
          </button>
        )}
        <button
          type="button"
          onClick={check}
          disabled={busy !== null}
          className="px-5 py-2.5 rounded-lg bg-[#161616] border border-[#2A2A2A] text-white text-sm font-semibold hover:border-[#333] transition-colors disabled:opacity-60 active:scale-[0.97]"
        >
          {busy === 'checking' ? t('fx.review.running') : t('fx.review.run')}
        </button>
      </div>
    </div>
  )
}
