'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ScrollStrip } from '../ScrollStrip'
import { segment } from '../ui'
import { useFinanceLang } from './lang'

/** The tabs of a section, the first of them being its front page. */
export function TabStrip({ tabs }: { tabs: readonly { href: string; key: string }[] }) {
  const pathname = usePathname()
  const { t, lang } = useFinanceLang()

  return (
    <ScrollStrip as="nav" current={`${pathname} ${lang}`} className="gap-1 flex-1">
      {tabs.map((tab, i) => {
        const active = i === 0 ? pathname === tab.href : pathname.startsWith(tab.href)
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? 'page' : undefined}
            className={segment(active, 'h-10 px-3.5')}
          >
            {t(tab.key)}
          </Link>
        )
      })}
    </ScrollStrip>
  )
}
