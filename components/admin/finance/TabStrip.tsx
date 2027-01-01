'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, type HTMLAttributes } from 'react'
import { useFinanceLang } from './lang'

/**
 * A row that scrolls sideways when it does not fit. What is chosen in it is
 * always brought into sight, and an edge that hides more fades out instead of
 * cutting a word. `current` changes whenever the choice or the words do.
 */
export function ScrollStrip({ as = 'div', current, className = '', children, ...rest }: HTMLAttributes<HTMLElement> & {
  as?: 'div' | 'nav'
  current: string
}) {
  const Tag = as as 'div'
  const strip = useRef<HTMLDivElement>(null)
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
    const on = el?.querySelector<HTMLElement>('[aria-current], [aria-pressed=true]')
    if (el && on) el.scrollLeft = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2
    look()
    window.addEventListener('resize', look)
    return () => window.removeEventListener('resize', look)
  }, [current, look])

  const fade = `linear-gradient(to right, ${more.left ? 'transparent' : '#000'}, #000 28px, #000 calc(100% - 28px), ${more.right ? 'transparent' : '#000'})`

  return (
    <Tag
      ref={strip}
      onScroll={look}
      style={{ maskImage: fade, WebkitMaskImage: fade }}
      className={`relative flex items-center overflow-x-auto scrollbar-none min-w-0 ${className}`}
      {...rest}
    >
      {children}
    </Tag>
  )
}

/** The tabs of a section, the first of them being its front page. */
export function TabStrip({ tabs }: { tabs: readonly { href: string; key: string }[] }) {
  const pathname = usePathname()
  const { t, lang } = useFinanceLang()

  return (
    <ScrollStrip as="nav" current={`${pathname} ${lang}`} className="gap-0.5 flex-1">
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
    </ScrollStrip>
  )
}
