import { ADMIN_SERIES, tone } from '@/lib/admin/theme'

/**
 * The colours of MFC's categories. Everything else it is painted with is the
 * panel's own (lib/admin/theme.ts).
 *
 * A category keeps the number of its colour, not the colour: the number is
 * never recomputed, so changing the period reorders a list without repainting
 * it, and the light and the dark theme each have their own step of the hue.
 *
 * What the eight are and are not good for, measured with the dataviz
 * validator: side by side in their own order they pass; any two of them, as a
 * ranked list will have them, do not. So colour is never asked to say which
 * category it is. Every row has the icon, the name, the amount and the share
 * written on it, and the tint only lets the eye find the row in the strip
 * above. That is also why there is no pie: in a ring the colour is the label.
 */
export const MFC_CHIP_SLOTS = ADMIN_SERIES.light

const slotOf = (slot: number) => {
  const n = MFC_CHIP_SLOTS.length
  // Checked when it is saved, but a store edited by hand must not break a screen.
  return ((slot % n) + n) % n
}

/** `#rgb` or `#rrggbb`, the two forms a colour input and a person produce. */
export const HEX_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i

/** `#abc` → `#aabbcc`; anything already long, or invalid, comes back as-is. */
export function expandHex(hex: string): string {
  const h = hex.trim().toLowerCase()
  return h.length === 4 && HEX_RE.test(h) ? `#${h[1]}${h[1]}${h[2]}${h[2]}${h[3]}${h[3]}` : h
}

type Coloured = { colorSlot: number; color?: string }

/** What a category is drawn in: the colour it was given by hand, or its number's. */
export function categoryColor(c: Coloured): string {
  const custom = (c.color ?? '').trim()
  return HEX_RE.test(custom) ? expandHex(custom) : `var(--a-s${slotOf(c.colorSlot)})`
}

/** The same as a hex, for a colour input, which takes nothing else. */
export function categoryHex(c: Coloured): string {
  const custom = (c.color ?? '').trim()
  return HEX_RE.test(custom) ? expandHex(custom) : MFC_CHIP_SLOTS[slotOf(c.colorSlot)].toLowerCase()
}

/**
 * WCAG contrast of two colours. Used to warn about one picked by hand that
 * would not be seen on the panel: a warning, never a refusal.
 */
export function contrastOnSurface(hex: string, surface: string): number {
  const lum = (h: string): number => {
    const v = expandHex(h).slice(1)
    const ch = [0, 2, 4].map((i) => {
      const c = parseInt(v.slice(i, i + 2), 16) / 255
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2]
  }
  if (!HEX_RE.test(hex.trim())) return 0
  const [hi, lo] = [lum(hex), lum(surface)].sort((a, b) => b - a)
  return (hi + 0.05) / (lo + 0.05)
}

/** Spending with no category yet. Grey: it is the absence of one, not one more. */
export const MFC_UNSORTED = tone('step4')

/** Budget states, always with a number beside them. */
export const MFC_BUDGET = { under: tone('green'), close: tone('yellow'), over: tone('red') } as const

export function budgetTone(ratio: number): keyof typeof MFC_BUDGET {
  if (ratio >= 1) return 'over'
  if (ratio >= 0.8) return 'close'
  return 'under'
}

/** How much of the category's colour is in its tile, where it is strongest and at the other end. */
export const TILE_TINT = [0.42, 0.14] as const

/**
 * The tile a category's icon sits on. The icon is black on it (white in the
 * dark), as every icon here is; the colour is only the light it stands in.
 */
export function tileBackground(color: string): string {
  const [strong, weak] = TILE_TINT.map((part) => `color-mix(in srgb, ${color} ${part * 100}%, ${tone('pill')})`)
  return `radial-gradient(120% 120% at 30% 110%, ${strong}, ${weak} 78%)`
}
