/**
 * The colours of the admin, Finance and MFC: one set for the light theme, one
 * for the dark. The layout writes them on <html> as variables, Tailwind reads
 * the variables (`bg-adm-card`, `text-adm-dim`), so a screen never names a hex
 * and never asks which theme it is in.
 *
 * Surfaces go from the back to the front: the page, a panel on it, a card on
 * the panel, a pill on the card. `inset` is the grey of a quiet button and of a
 * field. Every ink clears 4.5:1 on every surface (tests/e2e/admin-theme.spec).
 *
 * `red`, `green`, `blue`, `yellow` are fills: a button, a line, a dot. Their
 * `-ink` twins are the same hue as text. Text on red is black, not white:
 * 5.2:1 against 3.7:1.
 */
export const ADMIN_THEMES = {
  light: {
    page: '#E0E1DA', panel: '#F0F1EC', card: '#FAFAF8', pill: '#FFFFFF', inset: '#E8E9E3',
    line: '#E3E4DD', edge: '#CFD0C8',
    ink: '#1C1C1A', soft: '#484844', dim: '#5E5E58',
    red: '#F5402C', 'red-hi': '#FF5F4B', 'on-red': '#1A0B08', 'red-ink': '#B8230F',
    green: '#2DB51B', 'green-ink': '#1A6E10',
    blue: '#3A8DE6', 'blue-ink': '#1B5FA6',
    yellow: '#F0B41E', 'yellow-ink': '#755000',
    // The steps of a gauge that are not reached yet, and a track.
    step1: '#DEDED8', step2: '#C3C4BC', step3: '#9C9D95', step4: '#73746D',
    shade: '#1C1C1A',
  },
  dark: {
    page: '#141412', panel: '#1D1D1B', card: '#272725', pill: '#3B3B38', inset: '#323230',
    line: '#31312E', edge: '#4A4A46',
    ink: '#F5F5F0', soft: '#CBCBC4', dim: '#A9A9A1',
    red: '#F5402C', 'red-hi': '#FF6A55', 'on-red': '#1A0B08', 'red-ink': '#FF8A78',
    green: '#35B823', 'green-ink': '#62DD4F',
    blue: '#4C9BF0', 'blue-ink': '#7DB9F7',
    yellow: '#E5B02E', 'yellow-ink': '#F3C74B',
    step1: '#3A3A37', step2: '#55554F', step3: '#7C7D75', step4: '#A3A49B',
    shade: '#000000',
  },
} as const

export type AdminTheme = keyof typeof ADMIN_THEMES
export type AdminColor = keyof typeof ADMIN_THEMES.light

/**
 * The colours a category can have, in a fixed order; a category keeps its
 * number. Both rows are the dataviz reference order, stepped for the surface:
 * adjacent pairs pass every check of its validator on `card`. No row of a list
 * is told from another by colour alone: each has its icon, name and amount.
 */
export const ADMIN_SERIES = {
  light: ['#2A78D6', '#EB6834', '#1BAF7A', '#EDA100', '#E87BA4', '#008300', '#4A3AA7', '#E34948'],
  dark: ['#3987E5', '#D95926', '#199E70', '#C98500', '#D55181', '#008300', '#9085E9', '#E66767'],
} as const

/** Where the choice is kept, and the attribute of <html> that carries it. */
export const ADMIN_THEME_KEY = 'maze_admin_theme'

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(' ')

/** `rgb(var(--a-red))`: for a style or an SVG attribute, where there is no class. */
export const tone = (name: AdminColor, alpha?: number) => `rgb(var(--a-${name})${alpha === undefined ? '' : ` / ${alpha}`})`

/**
 * The variables of one theme. The site's own (`--bg`, `--lime`…) get the same
 * colours, because the focus ring, the scrollbar and the selection read them.
 */
function vars(theme: AdminTheme): string {
  const c = ADMIN_THEMES[theme]
  const own = Object.entries(c).map(([k, v]) => `--a-${k}:${channels(v)}`)
  const series = ADMIN_SERIES[theme].map((v, i) => `--a-s${i}:${v}`)
  const site = {
    bg: c.page, surface: c.card, gray: c.inset, border: c.edge, text: c.ink, muted: c.dim,
    lime: c.ink, 'on-accent': c.page, 'accent-hover': c.soft, dot: c.ink,
  }
  const twins = { bg: c.page, surface: c.card, border: c.edge, text: c.ink, muted: c.dim, lime: c.ink }
  return [
    ...own, ...series,
    ...Object.entries(site).map(([k, v]) => `--${k}:${channels(v)}`),
    ...Object.entries(twins).map(([k, v]) => `--color-${k}:${v}`),
    `color-scheme:${theme} !important`,
  ].join(';')
}

/**
 * The public site puts .light or .dark on <html> for every page, the admin
 * included, and sets the colour scheme inline. The admin has a choice of its
 * own, so every case is named here. A preview box that is itself .light or
 * .dark keeps the site's values: these rules name <html> only.
 */
export const ADMIN_CSS = `
:root, html.light, html.dark { ${vars('light')} }
html[data-admin="dark"], html.light[data-admin="dark"], html.dark[data-admin="dark"] { ${vars('dark')} }
`

/** Runs before the first paint, so a dark panel never flashes white. */
export const ADMIN_THEME_SCRIPT = `try{document.documentElement.dataset.admin=localStorage.getItem('${ADMIN_THEME_KEY}')==='dark'?'dark':'light'}catch(e){document.documentElement.dataset.admin='light'}`
