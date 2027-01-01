'use client'

import { useState } from 'react'

/**
 * HTML put on the page once and then left alone. The object is kept because
 * React writes `innerHTML` again whenever it gets a new one, and it gets one
 * on every step to another page of the site: whatever the pasted script had
 * drawn in here would be gone, and a script written this way does not run
 * twice. The wrapper takes no room.
 */
export function PastedHtml({ html, place }: { html: string; place: string }) {
  const [once] = useState({ __html: html })
  return <div data-site-code={place} style={{ display: 'contents' }} suppressHydrationWarning dangerouslySetInnerHTML={once} />
}
