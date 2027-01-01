'use client'

import Link from 'next/link'
import { useState } from 'react'
import { formatMoney } from '@/lib/finance/money'
import { tone as paint } from '@/lib/admin/theme'
import { MFC_UNSORTED, categoryColor } from '@/lib/mfc/palette'
import type { Currency } from '@/lib/finance/types'
import type { MfcCategoryTotal } from '@/lib/mfc/types'
import { useFinanceLang } from '../lang'
import { catLabel } from './shared'
import { Card, CardHead, CategoryIcon, FillRow, Icon, button } from './ui'

/** Past this many the list folds: a screen of slivers says less than one line. */
const FOLD_AT = 7

/**
 * Where the money went — the answer this whole tab exists to give.
 *
 * A ranked list, not a pie: spending splits across some eighteen categories,
 * and no eight hues can be told apart when any two may be neighbours (see
 * lib/mfc/palette.ts). Every row is its own bar: the tint reaches as far as its
 * part of the largest one, and the icon, the name, the amount and the share are
 * written on it. The tint and the segment of the strip have the category's own
 * colour, so the eye finds one by the other.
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
    <Card flush className="overflow-hidden p-1">
      <div className="px-3 pb-4 pt-3 sm:px-4 sm:pt-4">
        <CardHead title={t('mfc.whereItGoes')} hint={leadCount > 1 ? leading : t('mfc.whereItGoesHint')} />
        <div className="mt-4 flex h-[7px] gap-[3px]" role="img" aria-label={leading}>
          {categories.slice(0, STRIP_MAX).map((c) => (
            <span
              key={key(c)}
              className="h-full rounded-full transition-opacity duration-150"
              style={{
                width: `${Math.max(c.share * 100, 1)}%`,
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
              className="h-full rounded-full"
              style={{ width: `${(restTotal / (total || 1)) * 100}%`, background: paint('step2') }}
              title={`${t('mfc.otherCats', { n: categories.length - STRIP_MAX })} · ${money(restTotal)}`}
            />
          )}
        </div>
      </div>

      <ul className="space-y-[3px]">
        {ranked.map((c) => (
          <li key={key(c)}>
            <FillRow
              href={`/login/mfc/expenses?category=${key(c)}`}
              onMouseEnter={() => setFocus(key(c))}
              onMouseLeave={() => setFocus(null)}
              part={c.total / max}
              color={tone(c)}
              icon={<CategoryIcon category={c.categoryId ? c : null} size={34} />}
              count={<span className="block text-right max-sm:hidden">{t('mfc.times', { n: c.count })}</span>}
              value={<span className="block text-right">{money(c.total)}<span className="block text-[12px] text-adm-soft">{pct(c.share)}</span></span>}
              className={`[&>span:nth-child(2)]:w-[34px] ${focus !== null && focus !== key(c) ? 'opacity-60' : ''}`}
            >
              <span className="block truncate">{catLabel(c, lang, t('mfc.uncategorised'))}</span>
              {!c.categoryId && <span className="block text-[12px] text-adm-soft">{t('mfc.sortThem')}</span>}
            </FillRow>
          </li>
        ))}
      </ul>

      {folds && (
        <button type="button" onClick={() => setAll((v) => !v)} aria-expanded={all} className={button('quiet', 'mt-1 w-full text-[13px]')}>
          {all ? t('mfc.showLess') : t('mfc.showAllCats', { n: categories.length })}
          <Icon name={all ? 'caret-up' : 'caret-down'} size={12} />
        </button>
      )}
    </Card>
  )
}
