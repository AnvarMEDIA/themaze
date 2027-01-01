import type { ReactNode } from 'react'
import { Reveal } from './Reveal'

/**
 * The top of a section on the homepage: its <h2>, and beside it a line of
 * text or a link. Without the small capitals that used to sit above every
 * heading and say the same thing twice ("What we do" over "Services").
 */
export function SectionHead({ title, label, children }: { title: ReactNode; label?: string; children?: ReactNode }) {
  return (
    <Reveal className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4 mb-10 md:mb-14">
      <div>
        {label && <p className="label-sm text-maze-muted mb-4">{label}</p>}
        <h2 className="display-md text-maze-cream max-w-[20ch]">{title}</h2>
      </div>
      {children}
    </Reveal>
  )
}
