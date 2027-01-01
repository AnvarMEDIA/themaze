'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ARCHIVES, booksOf, CURRENT, type Books } from '@/lib/finance/books'
import { todayStudio } from '@/lib/finance/date'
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
  if (pathname.startsWith('/admin/finance/unlock')) return null

  // One client or one filter of one year may not be there in another.
  const screen = /^\/[a-z]+/.exec(pathname.slice(books.href().length))?.[0] ?? ''
  const tab = (to: Books, label: string) => {
    const here = to.year === books.year
    return (
      <Link
        key={label}
        href={booksRoot(to) + (to.year === null || inArchive(screen) ? screen : '')}
        aria-current={here ? 'page' : undefined}
        className={`px-3 py-1.5 rounded-md text-[12px] font-semibold whitespace-nowrap tabular-nums transition-[color,background-color,transform] duration-150 ease-out active:scale-[0.97] ${
          here ? 'bg-[#C8FF47]/12 text-[#C8FF47]' : 'text-[#999] hover:text-white'
        }`}
      >
        {label}
      </Link>
    )
  }

  return (
    <div className="px-4 sm:px-6 pt-4 max-w-[1400px] mx-auto flex flex-wrap items-center gap-x-4 gap-y-2">
      <nav aria-label={t('books.label')} className="flex items-center gap-0.5 rounded-lg border border-[#232323] bg-[#0D0D0D] p-0.5">
        {tab(CURRENT, yearsInUse())}
        {[...ARCHIVES].reverse().map((b) => tab(b, t('books.archive', { year: b.year! })))}
      </nav>
      {books.archived && <p className="text-[12px] text-[#FFD447]">{t('books.readOnly', { year: books.year! })}</p>}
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
    <p className="text-[12px] text-[#FFD447]">
      {year === null ? t('books.goesToCurrent', { year: CURRENT.from.slice(0, 4) }) : t('books.goesToArchive', { year })}
    </p>
  )
}
