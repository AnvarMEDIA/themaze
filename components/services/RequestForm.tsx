'use client'

import { useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { FormNeedsScript } from '@/components/ui/FormNeedsScript'
import type { ServiceSlug } from '@/lib/services'

const Placeholder = () => <div aria-hidden="true" data-form-room className="min-h-[52rem] sm:min-h-[38rem]" />

const ContactForm = dynamic(
  () => import('@/components/contact/ContactForm').then((m) => m.ContactForm),
  { ssr: false, loading: Placeholder },
)

/**
 * The contact form at the end of a service page, with the service chosen.
 *
 * Its scripts (the phone field with every country's flag) weigh as much as
 * the rest of the page, and the form is at the very bottom: they are fetched
 * when the visitor comes within a screen or so of it.
 */
export function RequestForm({ service }: { service: ServiceSlug }) {
  const box = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(false)

  useEffect(() => {
    if (!box.current) return
    const watch = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setNear(true); watch.disconnect() }
    }, { rootMargin: '900px 0px' })
    watch.observe(box.current)
    return () => watch.disconnect()
  }, [])

  return (
    <div ref={box}>
      <FormNeedsScript />
      {near ? <ContactForm initialService={service} /> : <Placeholder />}
    </div>
  )
}
