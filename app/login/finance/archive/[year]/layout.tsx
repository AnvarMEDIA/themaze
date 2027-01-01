import { notFound } from 'next/navigation'
import { archiveOf } from '@/lib/finance/books'

/** An archived year's screens are the same ones as the books in use: see useBooks. */
export default function ArchiveLayout({ children, params }: { children: React.ReactNode; params: { year: string } }) {
  if (!archiveOf(params.year)) notFound()
  return children
}
