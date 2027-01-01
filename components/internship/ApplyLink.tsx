'use client'

import { useReducedMotion } from 'framer-motion'
import { Arrow } from '@/components/ui/Arrow'

/**
 * "Apply" in the hero: glides down to the form and puts the cursor in its
 * first field, so the next keystroke is the name. A plain #apply link without
 * JavaScript, and an instant jump for reduced motion.
 */
export function ApplyLink({ label }: { label: string }) {
  const reduce = useReducedMotion()

  const onClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const target = document.getElementById('apply')
    if (!target) return
    e.preventDefault()
    const top = target.getBoundingClientRect().top + window.scrollY - 24
    window.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' })
    history.replaceState(null, '', '#apply')
    document.getElementById('if-name')?.focus({ preventScroll: true })
  }

  return (
    <a
      href="#apply"
      onClick={onClick}
      className="btn btn-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-maze-cream focus-visible:ring-offset-2 focus-visible:ring-offset-maze-black"
    >
      {label}
      <Arrow direction="down" className="btn-arrow" />
    </a>
  )
}
