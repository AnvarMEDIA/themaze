/**
 * One figure with its name. The size follows the screen, so that "−944,3 млн
 * сум" stays inside half a phone; what still does not fit goes to the next
 * line, never over the edge. The hint wraps for the same reason.
 */
export function Tile({ label, value, accent, hint, hintAlert = false, alt, delta }: {
  label: string
  value: string
  accent: string
  hint?: string
  hintAlert?: boolean
  /** The same amount in other currencies. */
  alt?: string[]
  /** Next to the amount: how it changed. */
  delta?: React.ReactNode
}) {
  return (
    <div className="min-w-0 rounded-xl bg-[#0D0D0D] border border-[#1E1E1E] p-4 sm:p-5">
      <div className="flex items-center gap-2 mb-3">
        <span className="w-1.5 h-1.5 flex-shrink-0 rounded-full" style={{ background: accent }} />
        <p className="text-[11px] text-[#8A8A8A]">{label}</p>
      </div>
      <div className="flex items-baseline gap-2 flex-wrap">
        <p className="min-w-0 text-[clamp(15px,4.6vw,22px)] font-bold text-white tabular-nums leading-none">{value}</p>
        {delta}
      </div>
      {alt && alt.length > 0 && (
        <div className="mt-2.5 pt-2.5 border-t border-[#1A1A1A] space-y-1 fin-fade">
          {alt.map((v) => (
            <p key={v} className="text-[12px] text-[#9a9a9a] tabular-nums leading-none">{v}</p>
          ))}
        </div>
      )}
      {hint && <p className={`text-[11px] mt-2 leading-snug ${hintAlert ? 'text-[#E27A5C]' : 'text-[#8A8A8A]'}`}>{hint}</p>}
    </div>
  )
}
