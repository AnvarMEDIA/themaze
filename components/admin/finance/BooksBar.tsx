'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ARCHIVES, booksOf, CURRENT, type Books } from '@/lib/finance/books'
import { todayStudio } from '@/lib/finance/date'
import { segment } from '../ui'
import { useFinanceLang } from './lang'
import { booksRoot, inArchive, useBooks } from './useBooks'

/** "2027", and "2027–2028" once the next year has begun and this one is still open. */
function yearsInUse(): string {
  const first = CURRENT.from.slice(0, 4), last = todayStudio().slice(0, 4)
  return first < last ? `${first}–${last}` : first
}

/** Which year's books are on the screen, and the same screen of another year. */
export function BooksBar() {
  const pathname = usePathname()
  const { t } = useFinanceLang()
  const books = useBooks()
  if (pathname.startsWith('/login/finance/unlock')) return null

  // One client or one filter of one year may not be there in another.
  const screen = /^\/[a-z]+/.exec(pathname.slice(books.href().length))?.[0] ?? ''
  const tab = (to: Books, label: string) => {
    const here = to.year === books.year
    return (
      <Link
        key={label}
        href={booksRoot(to) + (to.year === null || inArchive(screen) ? screen : '')}
        aria-current={here ? 'page' : undefined}
        className={segment(here, 'tabular-nums')}
      >
        {label}
      </Link>
    )
  }

  return (
    <div className="px-3 sm:px-4 pt-2 max-w-[1400px] mx-auto flex flex-wrap items-center gap-x-4 gap-y-2">
      <nav aria-label={t('books.label')} className="flex items-center gap-1 rounded-adm bg-adm-panel/70 p-[3px]">
        {tab(CURRENT, yearsInUse())}
        {[...ARCHIVES].reverse().map((b) => tab(b, t('books.archive', { year: b.year! })))}
      </nav>
      {books.archived && <p className="text-[12px] text-adm-yellow-ink">{t('books.readOnly', { year: books.year! })}</p>}
    </div>
  )
}

/** Said before saving: a record with a day of other books will not be on this screen. */
export function OtherBooksNote({ day }: { day: string }) {
  const { t } = useFinanceLang()
  const { year: here } = useBooks()
  const { year } = booksOf(day)
  if (!day || year === here) return null
  return (
    <p className="text-[12px] text-adm-yellow-ink">
      {year === null ? t('books.goesToCurrent', { year: CURRENT.from.slice(0, 4) }) : t('books.goesToArchive', { year })}
    </p>
  )
}
