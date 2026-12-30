'use client'

import { Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import type { MonthLedger } from '@/lib/finance/calendar'
import { Calendar } from '@/components/admin/finance/Calendar'
import { useFinanceLang } from '@/components/admin/finance/lang'
import { useLoad } from '@/components/admin/finance/useLoad'
import { LoadError } from '@/components/admin/finance/LoadError'
import {
  calendarHref, isValidMonth, readCalMonth, writeCalMonth,
} from '@/components/admin/finance/calendarMonth'

export default function CalendarPage() {
  // useSearchParams needs a Suspense boundary to keep the route static-safe.
  return (
    <Suspense fallback={<CalendarSkeleton />}>
      <CalendarTab />
    </Suspense>
  )
}

function CalendarTab() {
  const params = useSearchParams()
  const { t } = useFinanceLang()

  const [month, setMonth] = useState('')
  const [ledger, setLedger] = useState<MonthLedger | null>(null)

  // A `?month=` link wins over the remembered month; otherwise pick up where
  // the studio left off. Resolved after mount because localStorage is
  // client-only, and an empty month means "not decided yet" so the first
  // fetch isn't fired against the wrong window.
  useEffect(() => {
    const fromUrl = params.get('month')
    setMonth(isValidMonth(fromUrl) ? fromUrl : readCalMonth())
  }, [params])

  const { state, load } = useLoad<[MonthLedger]>(
    month ? [`/api/finance/calendar?month=${month}`] : null, setLedger,
  )

  const changeMonth = (m: string) => {
    setMonth(m)
    writeCalMonth(m)
    // history.replaceState, not router.replace: the URL should stay shareable
    // without re-running the route and re-mounting the grid on every ‹ › click.
    try { window.history.replaceState(null, '', calendarHref(m)) } catch { /* ignore */ }
  }

  if (!month) return <CalendarSkeleton />

  return (
    <div className="px-4 sm:px-6 py-6 sm:py-8 max-w-[1400px] mx-auto">
      <div className="mb-6">
        <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">{t('cal.title')}</h1>
        <p className="text-sm text-[#8A8A8A] mt-1">{t('cal.subtitle')}</p>
      </div>

      {state === 'failed' ? <LoadError onRetry={load} /> : (
        <Calendar
          // Another month's figures are not this one's, not even for a moment.
          ledger={ledger?.month === month ? ledger : null}
          month={month}
          onMonthChange={changeMonth}
        />
      )}
    </div>
  )
}

function CalendarSkeleton() {
  return (
    <div className="px-4 sm:px-6 py-6 sm:py-8 max-w-[1400px] mx-auto">
      <div className="h-8 w-56 bg-[#141414] rounded animate-pulse mb-8" />
      <div className="h-[560px] rounded-xl bg-[#0D0D0D] border border-[#1A1A1A] animate-pulse" />
    </div>
  )
}
