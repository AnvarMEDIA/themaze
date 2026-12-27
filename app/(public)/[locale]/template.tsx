'use client'

import { useEffect, useState } from 'react'

// Whether the visitor has already moved between pages in this tab. Only an
// effect sets it, so it stays false on the server and through hydration.
let navigated = false

/**
 * The page's entrance. A `template` (not `layout`) re-mounts on every
 * navigation, giving each page a clean enter animation without a fragile
 * exit-animation router hack.
 *
 * The page a visitor lands on is visible from the first paint and only
 * settles into place (.page-in in app/globals.css). It used to arrive at
 * opacity 0, the whole of it, and wait for the scripts to show it. Pages
 * opened from inside the site fade in as before.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  const [inside] = useState(() => navigated)

  useEffect(() => { navigated = true }, [])

  return (
    <div className="page-in" data-navigated={inside ? '' : undefined}>
      {children}
    </div>
  )
}
