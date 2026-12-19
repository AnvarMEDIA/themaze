'use client'

import { useEffect } from 'react'

/**
 * Keeps <html lang> on the page's language. The server writes it (app/
 * layout.tsx), but the root layout is not rendered again when the switcher
 * changes language in the browser, so /uz/services opened from /services
 * kept saying lang="en" — a screen reader would read Uzbek with English
 * phonetics until the next full load.
 */
export function DocumentLang({ locale }: { locale: string }) {
  useEffect(() => {
    if (document.documentElement.lang !== locale) document.documentElement.lang = locale
  }, [locale])
  return null
}
