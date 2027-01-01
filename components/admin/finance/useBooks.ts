'use client'

import { useMemo } from 'react'
import { usePathname } from 'next/navigation'
import { archiveOf, CURRENT, type Books } from '@/lib/finance/books'

/** Whether an archived year has this screen. Schedules and settings are not any year's. */
export const inArchive = (path: string) => !/^\/(recurring|settings)/.test(path)

/** Where the screens of these books are. */
export const booksRoot = ({ year }: Books) => (year === null ? '/admin/finance' : `/admin/finance/archive/${year}`)

/**
 * Which books the screen is about. An archived year has the same screens at
 * addresses of its own, so the address is what says it.
 */
export function useBooks() {
  const pathname = usePathname()
  return useMemo(() => {
    const books = archiveOf(/^\/admin\/finance\/archive\/(\d{4})(?:\/|$)/.exec(pathname)?.[1]) ?? CURRENT
    return {
      ...books,
      archived: books.year !== null,
      /** Another screen of the same books: href('/projects'). */
      href: (path = '') => booksRoot(books) + path,
      /** The finance API, asked about these books: api('/summary?preset=year'). */
      api: (path: string) => `/api/finance${path}${books.year === null ? '' : `${path.includes('?') ? '&' : '?'}books=${books.year}`}`,
    }
  }, [pathname])
}
