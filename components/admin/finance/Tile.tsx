import { Figure, TILE, cx } from '../ui'

/**
 * One figure with its name. The size follows the screen, so that "−944,3 млн
 * сум" stays inside half a phone; what still does not fit goes to the next
 * line, never over the edge. The hint wraps for the same reason.
 */
export function Tile({ label, value, accent, hint, hintAlert = false, alt, delta, className }: {
  label: string
  value: string
  /** A ring beside the name, for a figure that is also a line of a chart. */
  accent?: string
  hint?: string
  hintAlert?: boolean
  /** The same amount in other currencies. */
  alt?: string[]
  /** Next to the amount: how it changed. */
  delta?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cx(TILE, 'flex flex-col p-4', className)}>
      <p className="mb-3 flex items-center gap-2 text-[13px] leading-snug text-adm-soft">
        {accent && <span className="h-2 w-2 shrink-0 rounded-full border-[1.5px]" style={{ borderColor: accent }} />}
        {label}
      </p>
      <div className="mt-auto flex flex-wrap items-baseline gap-x-2.5 gap-y-1.5">
        <p className="min-w-0 leading-none text-adm-ink"><Figure text={value} className="text-[clamp(21px,6.4vw,30px)] !tracking-[-0.03em]" unit="text-[13px]" /></p>
        {delta}
      </div>
      {alt && alt.length > 0 && (
        <div className="fin-fade mt-3 space-y-1.5">
          {alt.map((v) => <p key={v} className="text-[12px] leading-none tabular-nums text-adm-soft">{v}</p>)}
        </div>
      )}
      {hint && <p className={cx('mt-2.5 text-[12px] leading-snug', hintAlert ? 'text-adm-red-ink' : 'text-adm-dim')}>{hint}</p>}
    </div>
  )
}
