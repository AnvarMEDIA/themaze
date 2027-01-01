'use client'

import { useCallback, useEffect, useRef, useState, type HTMLAttributes } from 'react'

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
