import { readStoreStrict, writeStore } from '../store'
import { DEFAULT_FINANCE_SETTINGS } from './money'
import { getCbuRates, getCbuRatesOn } from './cbuRates'
import { CURRENCIES, type Currency, type FinanceSettings } from './types'

const STORE_KEY = 'finance_settings'

/**
 * Throws when the settings could not be read. The defaults would pass for the
 * studio's own: another base currency, and figures converted into it.
 */
export async function getFinanceSettings(): Promise<FinanceSettings> {
  const stored = await readStoreStrict<FinanceSettings | null>(STORE_KEY, null)
  if (!stored) return DEFAULT_FINANCE_SETTINGS
  const baseCurrency = stored.baseCurrency ?? DEFAULT_FINANCE_SETTINGS.baseCurrency
  // Once settings exist, the stored rates are the whole truth. The seed rates
  // are NOT merged back in: doing so made a rate impossible to clear and, more
  // importantly, presented a hard-coded guess as if it were a real rate — so a
  // currency the admin never priced was converted with a stale number instead
  // of being reported as unrated. (They are also UZS-denominated, so merging
  // them under another base would be wrong outright.)
  return {
    baseCurrency,
    rates: stored.rates ?? {},
    autoRates: stored.autoRates ?? DEFAULT_FINANCE_SETTINGS.autoRates,
    updatedAt: stored.updatedAt ?? DEFAULT_FINANCE_SETTINGS.updatedAt,
  }
}

export async function saveFinanceSettings(
  input: Pick<FinanceSettings, 'baseCurrency' | 'rates' | 'autoRates'>,
): Promise<FinanceSettings> {
  const next: FinanceSettings = {
    baseCurrency: input.baseCurrency,
    rates: input.rates,
    autoRates: input.autoRates,
    updatedAt: new Date().toISOString(),
  }
  await writeStore<FinanceSettings>(STORE_KEY, next)
  return next
}

export interface EffectiveSettings extends FinanceSettings {
  ratesSource: 'cbu' | 'manual'
  ratesUpdatedAt: string | null
}

/**
 * The settings actually used for conversion. When `autoRates` is on, live CBU
 * rates (value of 1 unit in UZS) are cross-converted into the base currency
 * and overlaid on top of the manual rates; any currency CBU doesn't cover, or
 * a total CBU outage, falls back to the manual rate. This is what stats/summary
 * consume, so the dashboard always reflects the Central Bank when available.
 *
 * `day` asks for the bank's rates of that day instead of today's: an archived
 * year is counted at its last one, or its debts would change with the dollar.
 */
export async function getEffectiveFinanceSettings(day = ''): Promise<EffectiveSettings> {
  const settings = await getFinanceSettings()
  if (!settings.autoRates) {
    return { ...settings, ratesSource: 'manual', ratesUpdatedAt: null }
  }

  const dated = day ? await getCbuRatesOn(day) : null
  const cbu = dated ? { rates: dated.rates, fetchedAt: dated.date } : await getCbuRates()
  const cbuInUzs: Record<string, number> = { UZS: 1, ...cbu.rates }
  const baseInUzs = cbuInUzs[settings.baseCurrency]

  const derived: Partial<Record<Currency, number>> = {}
  if (baseInUzs && baseInUzs > 0) {
    for (const c of CURRENCIES) {
      if (c === settings.baseCurrency) continue
      const cInUzs = cbuInUzs[c]
      if (cInUzs && cInUzs > 0) derived[c] = cInUzs / baseInUzs
    }
  }

  // "Source: Central Bank" is only honest when the CBU actually covers every
  // non-base currency. A partial feed still supplies what it has, but the
  // label stays "manual" rather than vouching for rates it didn't provide.
  const needed = CURRENCIES.filter((c) => c !== settings.baseCurrency)
  const covered = needed.every((c) => derived[c] !== undefined)
  const hasAny = Object.keys(derived).length > 0

  return {
    ...settings,
    rates: hasAny ? { ...settings.rates, ...derived } : settings.rates,
    ratesSource: covered ? 'cbu' : 'manual',
    ratesUpdatedAt: covered ? cbu.fetchedAt : null,
  }
}
