'use client'

import { Button, Empty, PAGE } from '../ui'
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
    <div role="alert" className="adm-glow-yellow rounded-adm-lg bg-adm-panel">
      <Empty title={t(title)} hint={t(body)}><Button onClick={onRetry}>{t('load.retry')}</Button></Empty>
    </div>
  )
  return page ? <div className={PAGE}>{card}</div> : card
}

/** For a section's error.tsx: the screen itself broke, whatever the reason. */
export function ScreenError({ reset }: { error: Error; reset: () => void }) {
  return <LoadError page onRetry={reset} title="load.crashTitle" body="load.crashBody" />
}
