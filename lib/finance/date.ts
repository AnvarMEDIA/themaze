/**
 * Date helpers for the finance forms. Client-safe.
 *
 * Transaction/project dates are calendar dates ("YYYY-MM-DD"), not instants,
 * so they must be derived from the LOCAL calendar. `toISOString()` converts to
 * UTC first, which in Tashkent (UTC+5) makes every entry between 00:00 and
 * 05:00 default to yesterday.
 */

/** Today's date in the viewer's own timezone, as YYYY-MM-DD. */
export function todayLocal(d: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/**
 * A stretch of days the way a person writes it: "1–15 нояб.", "1 янв. – 15 нояб.
 * 2025 г.". The year is named only when it is not the current one.
 */
export function rangeLabel(from: string, to: string, locale: string, today: string = todayLocal()): string {
  const at = (date: string) => new Date(`${date}T00:00:00Z`)
  const year = from.slice(0, 4) === today.slice(0, 4) && to.slice(0, 4) === today.slice(0, 4)
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric', month: 'short', timeZone: 'UTC', ...(year ? {} : { year: 'numeric' }),
  }).formatRange(at(from), at(to))
}
