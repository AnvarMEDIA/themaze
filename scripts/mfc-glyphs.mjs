/**
 * Writes components/admin/finance/mfc/glyphs.ts from the Phosphor icon set.
 *
 *   npm pack @phosphor-icons/core && tar xzf phosphor-icons-core-*.tgz
 *   node scripts/mfc-glyphs.mjs ./package
 *
 * Only the icons that are used get in: the names in lib/mfc/icons.ts, and the
 * controls listed below. Run it again after adding one.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const set = process.argv[2]
if (!set) { console.error('Say where @phosphor-icons/core is unpacked'); process.exit(1) }

/** Controls: bold at 16–20px, and the bottom bar in its two states. */
const CONTROLS = {
  bold: [
    'plus', 'x', 'check', 'caret-up', 'caret-down', 'caret-right', 'arrow-up', 'arrow-down', 'arrows-down-up',
    'magnifying-glass', 'download-simple', 'lock-simple', 'archive', 'arrow-u-up-left', 'trash', 'note-pencil',
    'calendar-blank', 'backspace', 'warning', 'credit-card', 'money', 'bank', 'currency-btc', 'dots-three',
    'gauge', 'receipt', 'trophy', 'paper-plane-tilt', 'clock', 'link-simple', 'chat-circle-text', 'sliders-horizontal',
    'squares-four', 'list-bullets', 'tag',
  ],
  regular: ['squares-four', 'receipt', 'tag', 'telegram-logo'],
  fill: ['squares-four', 'receipt', 'tag', 'telegram-logo', 'check-circle', 'warning-circle'],
}

const read = (weight, name) => fs.readFileSync(path.join(set, 'assets', weight, `${name}${weight === 'regular' ? '' : `-${weight}`}.svg`), 'utf8')
const paths = (svg, soft) => [...svg.matchAll(/<path([^>]*)\/>/g)]
  .filter(([, a]) => a.includes('opacity="0.2"') === soft)
  .map(([, a]) => / d="([^"]+)"/.exec(a)[1]).join('')
const only = (svg, name) => {
  const other = svg.replace(/<\/?svg[^>]*>|<path[^>]*\/>/g, '').trim()
  if (other) throw new Error(`${name}: more than paths in it: ${other.slice(0, 80)}`)
  return svg
}

const choices = fs.readFileSync(path.join(root, 'lib/mfc/icons.ts'), 'utf8')
const names = [...new Set([...choices.matchAll(/^\s+i\('[^']+', '([^']+)'/gm)].map((m) => m[1]).concat('question'))]

const lines = [
  '/* eslint-disable */',
  '// Made by scripts/mfc-glyphs.mjs: do not edit by hand.',
  '// Phosphor Icons, MIT License, Copyright (c) 2023 Phosphor Icons — https://phosphoricons.com',
  '',
  '/** Two-tone category glyphs on a 256 grid: [the soft layer, the lines]. */',
  'export const GLYPHS: Record<string, readonly [string, string]> = {',
  ...names.map((n) => { const svg = only(read('duotone', n), n); return `  '${n}': ['${paths(svg, true)}', '${paths(svg, false)}'],` }),
  '}',
  '',
  '/** Single-tone glyphs of the controls, on the same grid. */',
  'export const CONTROLS = {',
  ...Object.entries(CONTROLS).flatMap(([w, list]) => list.map((n) => `  '${w === 'bold' ? n : `${n}-${w}`}': '${paths(only(read(w, n), n), false)}',`)),
  '} as const',
  '',
]
const out = path.join(root, 'components/admin/finance/mfc/glyphs.ts')
fs.writeFileSync(out, lines.join('\n'))
console.log(`${names.length} category glyphs, ${Object.values(CONTROLS).flat().length} controls, ${Math.round(fs.statSync(out).size / 1024)} KB`)
