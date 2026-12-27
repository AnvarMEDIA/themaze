'use client'

import { useEffect } from 'react'
import type Lenis from 'lenis'

/**
 * Smooth scrolling for a mouse wheel.
 *
 * Lenis smooths the wheel and leaves touch scrolling to the browser, so on a
 * phone it only cost: the library (with GSAP, which did nothing here but
 * call it every frame) was a third of the page's scripts. Now it is fetched
 * after the page is up, and only where there is a mouse and the visitor has
 * not asked for less motion.
 */
export function SmoothScroll({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let lenis: Lenis | null = null
    let frame = 0
    let gone  = false

    import('lenis').then(({ default: LenisScroll }) => {
      if (gone) return
      lenis = new LenisScroll({
        duration: 1.2,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
      })
      const step = (time: number) => {
        lenis?.raf(time)
        frame = requestAnimationFrame(step)
      }
      frame = requestAnimationFrame(step)
    }).catch(() => { /* The page scrolls as the browser scrolls it. */ })

    return () => {
      gone = true
      cancelAnimationFrame(frame)
      lenis?.destroy()
    }
  }, [])

  return <>{children}</>
}
