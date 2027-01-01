'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { CURRENCIES, type Currency } from '@/lib/finance/types'
import { formatMoney } from '@/lib/finance/money'
import { Blank, Button, Figure, Icon, PAGE, PageTitle, Panel, PanelHead, Switch, TILE, TILES } from '@/components/admin/ui'
import { Field, Text, Select, NumberField } from '@/components/admin/finance/fields'
import { useFinanceLang } from '@/components/admin/finance/lang'
import { FxBackfill } from '@/components/admin/finance/FxBackfill'
import { FxReview } from '@/components/admin/finance/FxReview'
import { BackupCard } from '@/components/admin/finance/BackupCard'
import { send, unlockHref } from '@/components/admin/finance/access'
import { useLoad } from '@/components/admin/finance/useLoad'
import { LoadError } from '@/components/admin/finance/LoadError'

interface SettingsResponse {
  baseCurrency: Currency
  autoRates: boolean
  rates: Partial<Record<Currency, number>>
  effectiveRates: Partial<Record<Currency, number>>
  ratesSource: 'cbu' | 'manual'
  ratesUpdatedAt: string | null
}

export default function FinanceSettingsPage() {
  const router = useRouter()
  const { t, locale } = useFinanceLang()
  const [base, setBase] = useState<Currency>('UZS')
  const [autoRates, setAutoRates] = useState(true)
  const [rates, setRates] = useState<Record<string, string>>({})
  const [effective, setEffective] = useState<Partial<Record<Currency, number>>>({})
  const [source, setSource] = useState<'cbu' | 'manual'>('cbu')
  const [updatedAt, setUpdatedAt] = useState<string | null>(null)
  const [savingS, setSavingS] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  /** Bumped by a restore: every card then starts again from the restored data. */
  const [restored, setRestored] = useState(0)

  // Password change
  const [cur, setCur] = useState('')
  const [nw, setNw] = useState('')
  const [confirm, setConfirm] = useState('')
  const [savingP, setSavingP] = useState(false)

  const apply = (s: SettingsResponse) => {
    setBase(s.baseCurrency)
    setAutoRates(s.autoRates)
    setRates(Object.fromEntries(Object.entries(s.rates).map(([k, v]) => [k, String(v)])))
    setEffective(s.effectiveRates ?? {})
    setSource(s.ratesSource ?? 'manual')
    setUpdatedAt(s.ratesUpdatedAt ?? null)
  }

  const { state, load } = useLoad<[SettingsResponse]>(['/api/finance/settings'], apply)

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingS(true)
    try {
      const cleanRates: Record<string, number> = {}
      for (const c of CURRENCIES) {
        if (c === base) continue
        const v = Number(rates[c] || 0)
        if (v > 0) cleanRates[c] = v
      }
      const res = await send('/api/finance/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ baseCurrency: base, rates: cleanRates, autoRates }),
      })
      if (res.status === 401) { router.push(unlockHref()); return }
      if (!res.ok) { toast.error(t('toast.saveFail')); return }
      apply((await res.json()) as SettingsResponse)
      toast.success(t('set.saved'))
    } finally {
      setSavingS(false)
    }
  }

  const refresh = async () => {
    setRefreshing(true)
    try {
      const res = await send('/api/finance/rates/refresh', { method: 'POST' })
      if (res.status === 401) { router.push(unlockHref()); return }
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean }
      if (res.ok && data.ok) toast.success(t('set.refreshed'))
      else toast.error(t('set.refreshFail'))
      await load()
    } finally {
      setRefreshing(false)
    }
  }

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (nw !== confirm) { toast.error(t('set.pwMismatch')); return }
    setSavingP(true)
    try {
      const res = await send('/api/finance/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ current: cur, password: nw }),
      })
      const { error } = await res.json().catch(() => ({})) as { error?: string }
      // The admin session is what lapsed: that says nothing about the password.
      if (error === 'Unauthorised') { router.push(unlockHref()); return }
      if (res.status === 401) { toast.error(t('set.pwWrong')); return }
      if (error === 'Invalid data') { toast.error(t('unlock.min8')); return }
      if (!res.ok) { toast.error(t('set.pwFail')); return }
      toast.success(t('set.pwChanged'))
      setCur(''); setNw(''); setConfirm('')
    } finally {
      setSavingP(false)
    }
  }

  const fmtDate = (iso: string | null) => {
    if (!iso || iso.startsWith('1970')) return t('set.ratesNever')
    try {
      return new Intl.DateTimeFormat(locale, {
        day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
      }).format(new Date(iso))
    } catch { return iso }
  }

  if (state === 'failed') return <LoadError page onRetry={load} />
  if (state === 'loading') return <div className={PAGE}><Blank className="h-96" /></div>

  const others = CURRENCIES.filter((c) => c !== base)

  return (
    <div className={PAGE}>
      <PageTitle title={t('set.title')} hint={t('set.subtitle')} />

      <div className="grid gap-2 lg:grid-cols-2 lg:items-start">
        <div className="grid min-w-0 gap-2">
          {/* Currency & rates */}
          <Panel>
            <form onSubmit={saveSettings} className="space-y-5">
              <PanelHead title={t('set.currencyTitle')} />
              <Field label={t('set.baseCurrency')} hint={t('set.baseHint')}>
                <Select value={base} onChange={(v) => setBase(v as Currency)} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />
              </Field>

              <div className={`${TILE} flex items-center justify-between gap-4 p-4`}>
                <div className="min-w-0">
                  <p className="text-[14px] text-adm-ink">{t('set.autoRates')}</p>
                  <p className="mt-0.5 text-[12px] leading-snug text-adm-dim">{t('set.autoRatesHint')}</p>
                </div>
                <Switch on={autoRates} onChange={setAutoRates} label={t('set.autoRates')} />
              </div>

              <div>
                <p className="mb-1.5 text-[13px] font-medium text-adm-soft">{t('set.rates')}</p>

                {autoRates ? (
                  <>
                    {/* Read-only CBU rates */}
                    <div className={TILES}>
                      {others.map((c) => (
                        <div key={c} className={`${TILE} flex items-baseline justify-between gap-3 px-4 py-3 tabular-nums`}>
                          <span className="text-[13px] text-adm-soft">1 {c}</span>
                          <span className="text-adm-ink">
                            {effective[c] ? <Figure text={formatMoney(effective[c] as number, base, { locale })} className="text-[20px] leading-none !tracking-[-0.03em]" unit="text-[13px]" /> : '—'}
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                      <p className="min-w-0 flex-1 basis-48 text-[12px] leading-snug text-adm-dim">
                        {source === 'cbu'
                          ? `${t('set.cbuSource')} · ${t('set.ratesUpdated', { date: fmtDate(updatedAt) })}`
                          : t('set.cbuUnavailable')}
                      </p>
                      <Button look="calm" onClick={refresh} disabled={refreshing}>
                        <Icon name="arrow-clockwise" size={15} className={refreshing ? 'animate-spin' : ''} />
                        {refreshing ? t('set.refreshing') : t('set.refreshNow')}
                      </Button>
                    </div>
                  </>
                ) : (
                  <>
                    {/* Manual rate inputs */}
                    <div className="space-y-2">
                      {others.map((c) => (
                        <label key={c} className="flex items-center gap-3 text-[14px] text-adm-soft">
                          <span className="w-16 shrink-0 tabular-nums">1 {c} =</span>
                          <span className="min-w-0 flex-1"><NumberField value={rates[c] ?? ''} onChange={(v) => setRates((p) => ({ ...p, [c]: v }))} placeholder="0" /></span>
                          <span className="w-10 shrink-0">{base}</span>
                        </label>
                      ))}
                    </div>
                    <p className="mt-2 text-[12px] leading-snug text-adm-dim">{t('set.ratesHint')}</p>
                  </>
                )}
              </div>

              <div className="flex justify-end">
                <Button type="submit" disabled={savingS}>{savingS ? t('common.saving') : t('set.saveSettings')}</Button>
              </div>
            </form>
          </Panel>

          {/* Change password */}
          <Panel>
            <form onSubmit={changePassword} className="space-y-4">
              <PanelHead title={t('set.pwTitle')} hint={t('set.pwSub')} />
              <Field label={t('set.pwCurrent')}><Text value={cur} onChange={setCur} type="password" required /></Field>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label={t('set.pwNew')}><Text value={nw} onChange={setNw} type="password" required /></Field>
                <Field label={t('set.pwConfirm')}><Text value={confirm} onChange={setConfirm} type="password" required /></Field>
              </div>
              <div className="flex justify-end">
                <Button look="calm" type="submit" disabled={savingP}>{savingP ? t('set.pwUpdating') : t('set.pwUpdate')}</Button>
              </div>
            </form>
          </Panel>
        </div>

        <div className="grid min-w-0 gap-2">
          {/* Backup — so the books are never hostage to this deployment. */}
          <BackupCard onRestored={() => { setRestored((n) => n + 1); load() }} />

          {/* Historical rates — the fix for figures that used to move. */}
          <FxBackfill key={`open-${restored}`} />
          <FxReview key={`review-${restored}`} />
        </div>
      </div>
    </div>
  )
}
