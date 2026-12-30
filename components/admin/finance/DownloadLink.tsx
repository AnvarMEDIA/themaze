'use client'

import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { send, unlockHref } from './access'
import { useFinanceLang } from './lang'

/**
 * A link to a file the server puts together. Followed as an ordinary link, a
 * failure would replace the screen with the browser's own error page.
 */
export function DownloadLink({ href, className, children }: {
  href: string
  className?: string
  children: React.ReactNode
}) {
  const router = useRouter()
  const { t } = useFinanceLang()

  const download = async (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return
    e.preventDefault()
    const res = await send(href, { cache: 'no-store' })
    if (res.status === 401) { router.push(unlockHref()); return }
    if (!res.ok) { toast.error(t('toast.downloadFail')); return }
    const url = URL.createObjectURL(await res.blob())
    const a = document.createElement('a')
    a.href = url
    a.download = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ?? 'export.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }

  return <a href={href} onClick={download} className={className}>{children}</a>
}
