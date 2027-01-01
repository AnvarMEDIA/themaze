import type { ReactNode } from 'react'
import { Link } from '@/i18n/navigation'
import { cn } from '@/lib/utils'
import { Arrow } from './Arrow'
import { PageTitle } from './PageTitle'

/** The way up from a page: to the list it belongs to. 44px high for a finger. */
export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="link-quiet">
      <Arrow direction="left" className="btn-arrow" />
      {children}
    </Link>
  )
}

/**
 * The top of a page: what section this is, its <h1>, a line under it. Every
 * page starts at the same height and on the same left edge; each used to have
 * its own, and the heading jumped from one page to the next.
 */
export function PageHeader({ label, title, sub, back, children, className }: {
  label?: ReactNode
  title: string
  sub?: ReactNode
  back?: { href: string; label: string }
  children?: ReactNode
  /** The inner container, for a page whose content is narrower than the site. */
  className?: string
}) {
  const Sub = typeof sub === 'string' ? 'p' : 'div'
  return (
    <header className={cn('px-6 md:px-10 pb-12 md:pb-20 border-b border-maze-border', back ? 'pt-24 md:pt-28' : 'pt-32 md:pt-40')}>
      <div className={cn('max-w-[1440px] mx-auto', className)}>
        {back && <div className="mb-4 md:mb-6"><BackLink href={back.href}>{back.label}</BackLink></div>}
        {label && <div className="label-sm text-maze-muted mb-4 md:mb-5">{label}</div>}
        <PageTitle className="display-md text-maze-cream max-w-[24ch]">{title}</PageTitle>
        {sub && <Sub className="body-lg text-maze-muted max-w-2xl mt-5 md:mt-6">{sub}</Sub>}
        {children}
      </div>
    </header>
  )
}
