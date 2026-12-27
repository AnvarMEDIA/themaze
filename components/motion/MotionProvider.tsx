'use client'

import { LazyMotion } from 'framer-motion'

const loadFeatures = () => import('./features').then((mod) => mod.default)

/**
 * Lets the public pages use Framer Motion without every visitor waiting for
 * all of it: components draw with the light `m.*` elements
 * (`import { m } from 'framer-motion'`), and the engine behind them comes
 * in a separate file once the page is running. Until then an `m.*` element is
 * simply drawn in its `initial` state, so nothing on the first screen may
 * start hidden (see .rise-in in app/globals.css).
 *
 * A `motion.*` element inside brings the whole library back into the first
 * load; .eslintrc.json forbids importing it on the public side. The admin
 * panel has no provider and keeps using `motion.*`: an `m.*` element there
 * would never leave its `initial` state.
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return <LazyMotion features={loadFeatures} strict>{children}</LazyMotion>
}
