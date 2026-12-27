'use client'

import dynamic from 'next/dynamic'

// Messages appear only after a form is sent, so the code that draws them is
// fetched after the page is up. A message raised before that waits for it.
const Toaster = dynamic(() => import('react-hot-toast').then((mod) => mod.Toaster), { ssr: false })

/** The public site's notifications, in its own colours. */
export function SiteToaster() {
  return (
    <Toaster
      position="bottom-right"
      toastOptions={{
        style: {
          background: 'rgb(var(--surface))',
          color: 'rgb(var(--text))',
          border: '1px solid rgb(var(--border))',
          fontFamily: 'var(--font-sans)',
        },
      }}
    />
  )
}
