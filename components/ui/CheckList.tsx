/** What you get, line by line; the mark keeps to the first line of a long one. */
export function CheckList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-3">
      {items.map((line) => (
        <li key={line} className="flex items-start gap-3 body-lg text-maze-cream">
          <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="w-4 h-4 mt-[0.42em] shrink-0">
            <path d="M3 8.5l3 3 7-7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>{line}</span>
        </li>
      ))}
    </ul>
  )
}
