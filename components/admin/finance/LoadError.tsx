'use client'

import { useFinanceLang } from './lang'

/**
 * Said instead of figures that could not be loaded. Never an empty state: "no
 * records yet" over books that are there is the one thing this screen must not
 * say.
 */
export function LoadError({
  onRetry, page = false, title = 'load.failTitle', body = 'load.failBody',
}: {
  onRetry: () => void
  /** The whole screen is missing, not one card on it. */
  page?: boolean
  title?: string
  body?: string
}) {
  const { t } = useFinanceLang()
  const card = (
    <div role="alert" className="rounded-xl border border-[#FFD447]/25 bg-[#FFD447]/[0.04] px-6 py-10 text-center">
      <p className="text-white font-semibold mb-1">{t(title)}</p>
      <p className="text-sm text-[#999] max-w-[420px] mx-auto">{t(body)}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-5 min-h-[44px] px-5 rounded-lg bg-[#C8FF47] text-[#0A0A0A] text-sm font-bold transition-[background-color,transform] duration-150 ease-out hover:bg-[#F0EEE6] active:scale-[0.97]"
      >
        {t('load.retry')}
      </button>
    </div>
  )
  return page ? <div className="px-4 sm:px-6 py-6 sm:py-8 max-w-[1400px] mx-auto">{card}</div> : card
}

/** For a section's error.tsx: the screen itself broke, whatever the reason. */
export function ScreenError({ reset }: { error: Error; reset: () => void }) {
  return <LoadError page onRetry={reset} title="load.crashTitle" body="load.crashBody" />
}
