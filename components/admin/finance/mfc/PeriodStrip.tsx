'use client'

import { useEffect, useState } from 'react'
import { PERIOD_PRESETS } from '@/lib/finance/period'
import { PERIOD_LABEL, type PeriodValue } from '../PeriodPicker'
import { ScrollStrip } from '../../ScrollStrip'
import { useFinanceLang } from '../lang'
import { resolveWindow } from './shared'
import { FIELD } from './ui'
import { segment } from '../../ui'

// Its own remembered period, deliberately not the studio dashboard's: personal
// spending is looked at by the month, company figures by the year, and sharing
// one key made each screen keep changing the other's window.
const KEY = 'maze_mfc_period'

/** The period of the section, the same on its screens. Null until it is read. */
export function useMfcPeriod(): [PeriodValue | null, (p: PeriodValue) => void] {
  const [period, setPeriod] = useState<PeriodValue | null>(null)

  useEffect(() => {
    let kept: Partial<PeriodValue> | null = null
    try { kept = JSON.parse(window.localStorage.getItem(KEY) ?? 'null') } catch { /* ignore */ }
    setPeriod({ preset: kept?.preset ?? 'month', from: kept?.from ?? '', to: kept?.to ?? '' })
  }, [])

  return [period, (p) => {
    setPeriod(p)
    try { window.localStorage.setItem(KEY, JSON.stringify(p)) } catch { /* ignore */ }
  }]
}

/** One line of periods, whatever the width; the dates of one's own under it. */
export function PeriodStrip({ value, onChange }: { value: PeriodValue; onChange: (v: PeriodValue) => void }) {
  const { t, lang } = useFinanceLang()
  const own = value.preset === 'custom'
  /** One's own dates start from the ones on the screen, not from "ever". */
  const pick = (preset: PeriodValue['preset']) => {
    const { from, to } = preset === 'custom' ? resolveWindow(value) : { from: '', to: '' }
    onChange({ preset, from, to })
  }

  const date = (which: 'from' | 'to') => (
    <input
      type="date"
      value={value[which]}
      min={which === 'to' ? value.from || undefined : undefined}
      max={which === 'from' ? value.to || undefined : undefined}
      onChange={(e) => onChange({ ...value, [which]: e.target.value })}
      aria-label={t(which === 'from' ? 'dash.periodFrom' : 'dash.periodTo')}
      className={`${FIELD} !bg-adm-panel sm:w-40`}
    />
  )

  return (
    <div className="mb-3">
      <ScrollStrip current={`${value.preset} ${lang}`} className="-mx-3 gap-1 px-3 sm:mx-0 sm:w-fit sm:max-w-full sm:rounded-adm sm:bg-adm-panel/70 sm:p-[3px]">
        {PERIOD_PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            aria-pressed={value.preset === preset}
            onClick={() => value.preset !== preset && pick(preset)}
            className={segment(value.preset === preset, 'px-3.5')}
          >
            {t(PERIOD_LABEL[preset])}
          </button>
        ))}
      </ScrollStrip>
      {own && (
        <div className="mt-2.5 flex items-center gap-2 fin-fade">
          {date('from')}<span className="text-adm-dim">–</span>{date('to')}
        </div>
      )}
    </div>
  )
}
