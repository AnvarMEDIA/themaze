/**
 * Talking to the finance API from a screen: what is common to every request,
 * whichever screen makes it.
 */
import { DEFAULT_FINANCE_SETTINGS } from '@/lib/finance/money'
import type { Currency, FinanceSettings } from '@/lib/finance/types'

/** /api/finance/settings, as far as converting amounts goes. */
export interface EffectiveRates {
  baseCurrency: Currency
  effectiveRates?: Partial<Record<Currency, number>>
}

/**
 * Settings that convert at the EFFECTIVE rates (the Central Bank's when
 * auto-rates is on): the ones the dashboard uses, so that the screens agree.
 */
export const convertingAt = (r: EffectiveRates): FinanceSettings => ({
  ...DEFAULT_FINANCE_SETTINGS, baseCurrency: r.baseCurrency, rates: r.effectiveRates ?? {},
})

/**
 * Where to send someone whose finance session has lapsed, and how to get them
 * back afterwards.
 *
 * The vault is shared by Finance and MFC, so the door is the same one, but
 * being dropped into the studio's books after typing a password is a small
 * betrayal of what you were doing.
 */
export function unlockHref(from?: string): string {
  const next = from ?? (typeof window === 'undefined' ? '' : window.location.pathname)
  return next ? `/admin/finance/unlock?next=${encodeURIComponent(next)}` : '/admin/finance/unlock'
}

/**
 * fetch for a change or a file. No connection comes back as an answer that is
 * not `ok`, like any other refusal, so that no screen has to remember to catch
 * it: the one that forgot said nothing at all.
 */
export function send(url: string, init?: RequestInit): Promise<Response> {
  return fetch(url, init).catch(() => Response.error())
}
