'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useFinanceLang } from './lang'

/**
 * The tabs of a section, the first of them being its front page. On a phone
 * they do not all fit: the strip scrolls, the open tab is always brought into
 * it, and an edge that hides more tabs fades out instead of cutting a word.
 */
export function TabStrip({ tabs }: { tabs: { href: string; key: string }[] }) {
  const pathname = usePathname()
  const { t, lang } = useFinanceLang()
  const strip = useRef<HTMLElement>(null)
  const [more, setMore] = useState({ left: false, right: false })

  const look = useCallback(() => {
    const el = strip.current
    if (!el) return
    const left = el.scrollLeft > 1
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 1
    setMore((m) => (m.left === left && m.right === right ? m : { left, right }))
  }, [])

  useEffect(() => {
    const el = strip.current
    const tab = el?.querySelector<HTMLElement>('[aria-current]')
    if (el && tab) el.scrollLeft = tab.offsetLeft - (el.clientWidth - tab.offsetWidth) / 2
    look()
    window.addEventListener('resize', look)
    return () => window.removeEventListener('resize', look)
  }, [pathname, lang, look])

  const fade = `linear-gradient(to right, ${more.left ? 'transparent' : '#000'}, #000 28px, #000 calc(100% - 28px), ${more.right ? 'transparent' : '#000'})`

  return (
    <nav
      ref={strip}
      onScroll={look}
      style={{ maskImage: fade, WebkitMaskImage: fade }}
      className="relative flex items-center gap-0.5 overflow-x-auto scrollbar-none min-w-0 flex-1"
    >
      {tabs.map((tab, i) => {
        const active = i === 0 ? pathname === tab.href : pathname.startsWith(tab.href)
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? 'page' : undefined}
            className={`px-3 py-1.5 rounded-lg text-[13px] font-medium whitespace-nowrap transition-colors duration-150 ${
              active ? 'bg-[#C8FF47]/10 text-[#C8FF47]' : 'text-[#888] hover:text-white hover:bg-[#161616]'
            }`}
          >
            {t(tab.key)}
          </Link>
        )
      })}
    </nav>
  )
}
