'use client'

import { Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { monthIn } from '@/lib/finance/books'
import type { MonthLedger } from '@/lib/finance/calendar'
import { Blank, PAGE, PageTitle } from '@/components/admin/ui'
import { Calendar } from '@/components/admin/finance/Calendar'
import { useFinanceLang } from '@/components/admin/finance/lang'
import { useBooks } from '@/components/admin/finance/useBooks'
import { useLoad } from '@/components/admin/finance/useLoad'
import { LoadError } from '@/components/admin/finance/LoadError'
import {
  calendarPath, isValidMonth, readCalMonth, writeCalMonth,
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
  const books = useBooks()

  const [month, setMonth] = useState('')
  const [ledger, setLedger] = useState<MonthLedger | null>(null)

  // A `?month=` link wins over the remembered month; otherwise pick up where
  // the studio left off. Resolved after mount because localStorage is
  // client-only, and an empty month means "not decided yet" so the first
  // fetch isn't fired against the wrong window.
  useEffect(() => {
    const fromUrl = params.get('month')
    setMonth(isValidMonth(fromUrl) ? monthIn(fromUrl, books) : readCalMonth(books))
  }, [params, books])

  const { state, load } = useLoad<[MonthLedger]>(
    month ? [books.api(calendarPath(month))] : null, setLedger,
  )

  const changeMonth = (m: string) => {
    setMonth(m)
    writeCalMonth(m, books)
    // history.replaceState, not router.replace: the URL should stay shareable
    // without re-running the route and re-mounting the grid on every ‹ › click.
    try { window.history.replaceState(null, '', books.href(calendarPath(m))) } catch { /* ignore */ }
  }

  if (!month) return <CalendarSkeleton />

  return (
    <div className={PAGE}>
      <PageTitle title={t('cal.title')} hint={t('cal.subtitle')} />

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
    <div className={PAGE}>
      <div className="mb-6 h-9 w-56 rounded-adm-sm bg-adm-ink/[0.06] motion-safe:animate-pulse" />
      <Blank className="h-[560px]" />
    </div>
  )
}
