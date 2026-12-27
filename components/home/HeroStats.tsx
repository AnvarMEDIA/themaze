import type { CSSProperties } from 'react'
import type { LocalStat } from '@/lib/homeStats'

/**
 * The strip of numbers at the bottom of the homepage's first screen. Its own
 * component, on props only, so the admin's "Numbers" page can show it as the
 * site does while it is being edited. Visible from the first paint, like the
 * heading above it: the numbers only settle into place (.rise-in).
 */
export function HeroStats({ stats }: { stats: LocalStat[] }) {
  return (
    // Positioned, so on the homepage it paints over the dots behind it.
    <div className="relative border-t border-maze-border">
      <div className="max-w-[1440px] mx-auto px-6 md:px-10 py-8 grid grid-cols-2 md:grid-cols-4 gap-6 md:gap-0">
        {stats.map(({ id, value, suffix, label }, i) => (
          <div
            key={id}
            style={{ '--rise': '12px', '--rise-delay': `${220 + i * 60}ms` } as CSSProperties}
            className="rise-in md:border-r md:last:border-r-0 border-maze-border md:px-8 first:pl-0"
          >
            <p className="display-md font-black text-maze-lime leading-none">{value}{suffix}</p>
            <p className="label-sm text-maze-muted mt-2">{label}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
