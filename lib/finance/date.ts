/**
 * What day it is for the company's books. Client-safe.
 *
 * The books keep the studio's clock (lib/siteTime), on the server and in the
 * browser alike. The server runs in UTC: left to its own calendar, from
 * midnight to 05:00 in Tashkent it still had yesterday, so on the 1st "this
 * month" was last month, and a payment due that day could not be recorded.
 *
 * Personal spending (MFC) goes by the phone's own clock instead: see
 * lib/mfc/period.
 */
import { siteDay } from '../stats/time'

/** Today at the studio, as YYYY-MM-DD. */
export const todayStudio = (at: Date = new Date()): string => siteDay(at)

/**
 * The same day as a Date, for code that reads the year, the month and the day
 * off one. Noon, so that nothing can knock it into the day beside it; it is
 * not the time of anything.
 */
export function studioNow(at: Date = new Date()): Date {
  const [y, m, d] = siteDay(at).split('-').map(Number)
  return new Date(y, m - 1, d, 12)
}

/**
 * A stretch of days the way a person writes it: "1–15 нояб.", "1 янв. – 15 нояб.
 * 2025 г.". The year is named only when it is not the current one.
 */
export function rangeLabel(from: string, to: string, locale: string, today: string = todayStudio()): string {
  const at = (date: string) => new Date(`${date}T00:00:00Z`)
  const year = from.slice(0, 4) === today.slice(0, 4) && to.slice(0, 4) === today.slice(0, 4)
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric', month: 'short', timeZone: 'UTC', ...(year ? {} : { year: 'numeric' }),
  }).formatRange(at(from), at(to))
}
