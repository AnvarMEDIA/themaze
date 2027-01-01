'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { formatMoney } from '@/lib/finance/money'
import type { Currency } from '@/lib/finance/types'
import type { MfcCategory, MfcExpense } from '@/lib/mfc/types'
import { distinctIcons } from '@/lib/mfc/icons'
import { useFinanceLang } from '@/components/admin/finance/lang'
import { send, unlockHref } from '@/components/admin/finance/access'
import { useLoad } from '@/components/admin/finance/useLoad'
import { CategoryForm } from '@/components/admin/finance/mfc/CategoryForm'
import { PageHead, Waiting } from '@/components/admin/finance/mfc/MfcNav'
import { Button, Card, CardHead, CategoryIcon, Empty, Icon, IconButton, Page } from '@/components/admin/finance/mfc/ui'
import { catLabel, moveCategory } from '@/components/admin/finance/mfc/shared'

const WIDTH = 960
/** Said once: these categories are meant to look alike. */
const ALIKE_KEY = 'maze_mfc_icons_alike'

export default function MfcCategoriesPage() {
  const router = useRouter()
  const { t, lang, locale } = useFinanceLang()
  const [cats, setCats] = useState<MfcCategory[]>([])
  const [expenses, setExpenses] = useState<MfcExpense[]>([])
  const [base, setBase] = useState<Currency>('UZS')
  const [showArchived, setShowArchived] = useState(false)
  const [ordering, setOrdering] = useState(false)
  const [alike, setAlike] = useState(true)
  /** The category in the form, 'new' for a blank one. */
  const [form, setForm] = useState<MfcCategory | 'new' | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    try { setAlike(window.localStorage.getItem(ALIKE_KEY) === '1') } catch { setAlike(false) }
  }, [])

  const { state, load } = useLoad<[{ categories: MfcCategory[]; expenses: MfcExpense[]; baseCurrency: Currency }]>(
    ['/api/finance/mfc/ledger'], (ledger) => {
      setCats(ledger.categories)
      setExpenses(ledger.expenses)
      setBase(ledger.baseCurrency)
    },
  )

  /** How much each category has actually been used — the reason to keep it. */
  const counts = useMemo(() => {
    const m = new Map<string, number>()
    for (const e of expenses) if (e.categoryId) m.set(e.categoryId, (m.get(e.categoryId) ?? 0) + 1)
    return m
  }, [expenses])

  const active = useMemo(() => cats.filter((c) => !c.archived), [cats])
  const archived = cats.filter((c) => c.archived)
  const limits = active.reduce((s, c) => s + c.monthlyLimit, 0)
  const proposed = useMemo(() => distinctIcons(active), [active])

  /**
   * Move one step up or down. Arrows rather than drag-and-drop: this list is
   * reordered rarely and read on a phone, where a drag competes with the
   * page's own scroll.
   */
  const move = async (id: string, dir: -1 | 1) => {
    const ordered = moveCategory(cats, id, dir, (c) => !c.archived)
    if (!ordered) return
    setCats(ordered)     // optimistic
    setSaving(true)
    const res = await send('/api/finance/mfc/categories', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: ordered.map((c) => c.id) }),
    })
    setSaving(false)
    if (res.status === 401) { router.push(unlockHref()); return }
    if (res.ok) setCats(await res.json())
    else { toast.error(t('toast.saveFail')); setCats(cats) } // back as it was: the change did not happen
  }

  /** One after another: two writes at once would each save the list without the other's change. */
  const change = async (changes: { id: string; part: Partial<MfcCategory> }[]) => {
    setSaving(true)
    let failed = false
    for (const { id, part } of changes) {
      const res = await send(`/api/finance/mfc/categories/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(part),
      })
      if (res.status === 401) { router.push(unlockHref()); return }
      if (!res.ok) { failed = true; break }
    }
    setSaving(false)
    if (failed) toast.error(t('toast.saveFail'))
    else toast.success(t('mfc.saved'))
    load()
  }

  const keepAlike = () => {
    setAlike(true)
    try { window.localStorage.setItem(ALIKE_KEY, '1') } catch { /* ignore */ }
  }

  if (state !== 'ready') {
    return <Waiting title={t('mfc.tabCats')} width={WIDTH} blocks={['h-11', 'h-96']} onRetry={state === 'failed' ? load : undefined} />
  }

  const row = (c: MfcCategory, i: number) => {
    const name = catLabel(c, lang, c.name)
    const count = counts.get(c.id) ?? 0
    return (
      <li key={c.id} className="flex items-center rounded-mfc-card border border-mfc-line bg-mfc-card pr-1.5 transition-colors duration-150 hover:border-mfc-dim/40">
        <button
          type="button"
          onClick={() => setForm(c)}
          disabled={ordering}
          className={`flex min-w-0 flex-1 items-center gap-3.5 rounded-mfc-card py-3 pl-3.5 pr-2 text-left transition-transform duration-150 ease-out active:scale-[0.99] ${c.archived ? 'opacity-60' : ''}`}
        >
          <CategoryIcon category={c} size={44} />
          <span className="min-w-0">
            <span className="block truncate text-[14px] font-medium text-mfc-ink">{name}</span>
            <span className="mt-0.5 block truncate text-[12px] tabular-nums text-mfc-dim">
              {count > 0 ? t('mfc.catCount', { n: count }) : t('mfc.catUnused')}
              {c.monthlyLimit > 0 && ` · ${t('mfc.upTo', { amount: formatMoney(c.monthlyLimit, base, { locale }) })}`}
            </span>
          </span>
        </button>

        {ordering ? (
          <span className="flex shrink-0">
            <IconButton icon="arrow-up" label={t('mfc.moveUp')} onClick={() => move(c.id, -1)} disabled={saving || i === 0} />
            <IconButton icon="arrow-down" label={t('mfc.moveDown')} onClick={() => move(c.id, 1)} disabled={saving || i === active.length - 1} />
          </span>
        ) : c.archived ? (
          <Button look="quiet" onClick={() => change([{ id: c.id, part: { archived: false } }])} disabled={saving} className="px-3 text-[13px]">
            <Icon name="arrow-u-up-left" />{t('mfc.unarchive')}
          </Button>
        ) : (
          <IconButton
            icon="archive"
            label={`${t('mfc.archive')}: ${name}`}
            hint={t('mfc.archiveHint')}
            onClick={() => change([{ id: c.id, part: { archived: true } }])}
            disabled={saving}
          />
        )}
      </li>
    )
  }

  return (
    <Page width={WIDTH}>
      <PageHead
        title={t('mfc.tabCats')}
        sub={t('mfc.catsSub', { n: active.length }) + (limits > 0 ? ` · ${t('mfc.limitsSub', { amount: formatMoney(limits, base, { locale }) })}` : '')}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {ordering ? (
          <>
            <Button onClick={() => setOrdering(false)}><Icon name="check" />{t('mfc.orderDone')}</Button>
            <p className="min-w-0 flex-1 basis-60 text-[13px] leading-snug text-mfc-soft">{t('mfc.orderHint')}</p>
          </>
        ) : (
          <>
            <Button onClick={() => setForm('new')}><Icon name="plus" />{t('mfc.newCategory')}</Button>
            {active.length > 1 && <Button look="calm" onClick={() => setOrdering(true)}><Icon name="arrows-down-up" />{t('mfc.reorder')}</Button>}
          </>
        )}
      </div>

      {!ordering && !alike && proposed.length > 0 && (
        <Card className="mb-4">
          <CardHead title={t('mfc.alikeTitle')} hint={t('mfc.alikeHint')} />
          <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-3">
            {proposed.map(({ category, icon }) => (
              <li key={category.id} className="flex items-center gap-2">
                <CategoryIcon category={category} size={32} />
                <Icon name="caret-right" size={11} className="text-mfc-dim" />
                <CategoryIcon category={{ ...category, icon }} size={32} />
                <span className="ml-1 text-[13px] text-mfc-soft">{catLabel(category, lang, category.name)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button look="calm" disabled={saving} onClick={() => change(proposed.map(({ category, icon }) => ({ id: category.id, part: { icon } })))}>
              {saving ? t('common.saving') : t('mfc.alikeFix')}
            </Button>
            <Button look="quiet" onClick={keepAlike}>{t('mfc.alikeKeep')}</Button>
          </div>
        </Card>
      )}

      {active.length === 0
        ? <Card><Empty glyph="tag" title={t('mfc.noCategories')} hint={t('mfc.orderHint')} /></Card>
        : <ul className={`grid grid-cols-1 gap-2 ${ordering ? 'max-w-[560px]' : 'md:grid-cols-2'}`}>{active.map(row)}</ul>}

      {!ordering && archived.length > 0 && (
        <section className="mt-6">
          <Button look="quiet" onClick={() => setShowArchived((v) => !v)} aria-expanded={showArchived} className="-ml-3 px-3 text-[13px]">
            <Icon name={showArchived ? 'caret-up' : 'caret-down'} size={12} />{t('mfc.archived')} · {archived.length}
          </Button>
          {showArchived && <ul className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-2">{archived.map(row)}</ul>}
        </section>
      )}

      <CategoryForm
        open={form !== null}
        onClose={() => setForm(null)}
        editing={form === 'new' ? null : form}
        categories={cats}
        baseCurrency={base}
        onSaved={load}
      />
    </Page>
  )
}
