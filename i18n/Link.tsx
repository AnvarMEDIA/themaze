'use client'

import type { ComponentProps, MouseEvent, TouchEvent } from 'react'
import { createNavigation } from 'next-intl/navigation'
import { routing } from './routing'

const { Link: PlainLink, useRouter } = createNavigation(routing)

type Props = ComponentProps<typeof PlainLink>

/**
 * A link that fetches its page once the visitor reaches for it: the pointer
 * is over it, or a finger is on it.
 *
 * Next's own fetches the page of every link that comes into view. With pages
 * built ahead that is the whole page and its scripts, so the homepage on a
 * phone would load the brief's phone field with every country's flag before
 * its own heading had settled, and a scroll to the footer some twenty pages.
 */
export function Link({ onMouseEnter, onTouchStart, ...props }: Props) {
  const router = useRouter()
  const { href, locale } = props
  const fetchPage = () => {
    if (typeof href === 'string' && href.startsWith('/')) router.prefetch(href, { locale })
  }
  return (
    <PlainLink
      {...props}
      prefetch={false}
      onMouseEnter={(e: MouseEvent<HTMLAnchorElement>) => { fetchPage(); onMouseEnter?.(e) }}
      onTouchStart={(e: TouchEvent<HTMLAnchorElement>) => { fetchPage(); onTouchStart?.(e) }}
    />
  )
}
