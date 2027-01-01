'use client'

import Link from 'next/link'
import { useState } from 'react'
import { formatMoney } from '@/lib/finance/money'
import { MFC_TRACK, MFC_UNSORTED, categoryColor } from '@/lib/mfc/palette'
import type { Currency } from '@/lib/finance/types'
import type { MfcCategoryTotal } from '@/lib/mfc/types'
import { useFinanceLang } from '../lang'
import { catLabel } from './shared'
import { Bar, Card, CardHead, CategoryIcon, Icon, button } from './ui'

/** Past this many the list folds: a screen of slivers says less than one line. */
const FOLD_AT = 7

/**
 * Where the money went — the answer this whole tab exists to give.
 *
 * A ranked bar list, not a pie. Spending splits across ~18 categories, and on
 * this surface no set of five or more hues clears the colour-blindness floors
 * when a slice can land anywhere in the ring (see lib/mfc/palette.ts for the
 * measured numbers). Here magnitude is carried by bar LENGTH, which stays
 * readable at any number of categories, and identity by the icon, the name,
 * the amount and the share printed on every row.
 *
 * The bar, the segment above it and the tile beside it all wear the category's
 * own colour. Colour is not doing the work — the row is fully labelled without
 * it — but it lets the eye join the strip to the list without a legend, and it
 * follows the category rather than its rank, so changing the period reorders
 * the list without repainting it.
 *
 * Every row opens the expenses behind it, for the same period. Money with no
 * category says what to do about it.
 */
export function CategoryBars({ categories, total, currency }: {
  categories: MfcCategoryTotal[]
  total: number
  currency: Currency
}) {
  const { t, lang, locale } = useFinanceLang()
  const [focus, setFocus] = useState<string | null>(null)
  const [all, setAll] = useState(false)

  if (categories.length === 0) return null

  const money = (v: number) => formatMoney(v, currency, { locale })
  const pct = (v: number) => `${(v * 100).toLocaleString(locale, { maximumFractionDigits: v < 0.1 ? 1 : 0 })}%`
  const max = categories[0]?.total || 1
  const key = (c: MfcCategoryTotal) => c.categoryId ?? 'none'
  // Uncategorised spending is grey: it is the absence of a category, not one
  // more of them, and giving it a hue would promote it to a peer of the rest.
  const tone = (c: MfcCategoryTotal) => (c.categoryId ? categoryColor(c) : MFC_UNSORTED)

  // How much of everything the leading few account for — the sentence a
  // person actually wants out of this panel.
  const leadCount = Math.min(3, categories.length)
  const leading = t('mfc.topShare', { n: leadCount, pct: pct(categories.slice(0, leadCount).reduce((s, c) => s + c.share, 0)) })

  // The strip shows what fits legibly; the rest is one honest remainder rather
  // than a row of slivers.
  const STRIP_MAX = 8
  const restTotal = categories.slice(STRIP_MAX).reduce((s, c) => s + c.total, 0)

  // One more row costs as much as the button that would hide it.
  const folds = categories.length > FOLD_AT + 1
  const ranked = folds && !all ? categories.slice(0, FOLD_AT) : categories

  return (
    <Card flush className="overflow-hidden">
      <div className="p-5">
        <CardHead title={t('mfc.whereItGoes')} hint={leadCount > 1 ? leading : t('mfc.whereItGoesHint')} />
        <div className="mt-4 flex h-3 gap-[2px] overflow-hidden rounded-full" role="img" aria-label={leading}>
          {categories.slice(0, STRIP_MAX).map((c) => (
            <span
              key={key(c)}
              className="h-full transition-opacity duration-150"
              style={{
                width: `${Math.max(c.share * 100, 0.6)}%`,
                background: tone(c),
                opacity: focus && focus !== key(c) ? 0.28 : 1,
              }}
              onMouseEnter={() => setFocus(key(c))}
              onMouseLeave={() => setFocus(null)}
              title={`${catLabel(c, lang, t('mfc.uncategorised'))} · ${money(c.total)} · ${pct(c.share)}`}
            />
          ))}
          {restTotal > 0 && (
            <span
              className="h-full"
              style={{ width: `${(restTotal / (total || 1)) * 100}%`, background: MFC_TRACK }}
              title={`${t('mfc.otherCats', { n: categories.length - STRIP_MAX })} · ${money(restTotal)}`}
            />
          )}
        </div>
      </div>

      <ul className="px-2 pb-2">
        {ranked.map((c) => (
          <li key={key(c)}>
            <Link
              href={`/admin/mfc/expenses?category=${key(c)}`}
              onMouseEnter={() => setFocus(key(c))}
              onMouseLeave={() => setFocus(null)}
              className={`group flex items-center gap-3 rounded-[14px] px-3 py-2.5 transition-[background-color,opacity,transform] duration-150 ease-out hover:bg-mfc-inset active:scale-[0.99] ${
                focus !== null && focus !== key(c) ? 'opacity-50' : ''
              }`}
            >
              <CategoryIcon category={c.categoryId ? c : null} />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-[14px] font-medium text-mfc-ink">{catLabel(c, lang, t('mfc.uncategorised'))}</span>
                  <span className="shrink-0 text-[14px] font-semibold tabular-nums text-mfc-ink">{money(c.total)}</span>
                </span>
                <span className="mt-1.5 flex items-center gap-3">
                  <Bar part={Math.max(c.total / max, 0.015)} color={tone(c)} className="flex-1" />
                  <span className="w-[84px] shrink-0 text-right text-[12px] tabular-nums text-mfc-dim">{pct(c.share)} · {t('mfc.times', { n: c.count })}</span>
                </span>
                {!c.categoryId && <span className="mt-1.5 block text-[12px] font-medium text-mfc-lime">{t('mfc.sortThem')}</span>}
              </span>
              <Icon name="caret-right" size={13} className="text-mfc-dim opacity-50 transition-opacity duration-150 group-hover:opacity-100 max-sm:hidden" />
            </Link>
          </li>
        ))}
      </ul>

      {folds && (
        <div className="px-5 pb-4">
          <button type="button" onClick={() => setAll((v) => !v)} aria-expanded={all} className={button('calm', 'w-full text-[13px]')}>
            {all ? t('mfc.showLess') : t('mfc.showAllCats', { n: categories.length })}
            <Icon name={all ? 'caret-up' : 'caret-down'} size={12} />
          </button>
        </div>
      )}
    </Card>
  )
}
