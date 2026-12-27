import { Fragment } from 'react'
import type { CSSProperties } from 'react'
import { cn } from '@/lib/utils'

/**
 * A page's <h1>: the words settle into place one after another.
 *
 * The text is visible in the HTML as it arrives, before any script, and only
 * the last few pixels of the way are animated (.rise-in in app/globals.css).
 * It used to rise from behind a mask, unseen until the scripts had started.
 */
export function PageTitle({ children, className }: { children: string; className?: string }) {
  return (
    // Each word is a box of its own, with a real space between them so the
    // heading reads as words; the word-spacing makes up the width the
    // headings have always been set to.
    <h1 className={cn('overflow-x-clip [word-spacing:0.078em]', className)}>
      {children.split(' ').map((word, i) => (
        <Fragment key={i}>
          {i > 0 && ' '}
          <span
            className="rise-in inline-block"
            style={{ '--rise': '0.3em', '--rise-delay': `${Math.min(i, 8) * 45}ms` } as CSSProperties}
          >
            {word}
          </span>
        </Fragment>
      ))}
    </h1>
  )
}
