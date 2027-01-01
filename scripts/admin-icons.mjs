/**
 * Writes components/admin/icons.ts and components/admin/finance/mfc/glyphs.ts
 * from the Phosphor icon set.
 *
 *   npm pack @phosphor-icons/core && tar xzf phosphor-icons-core-*.tgz
 *   node scripts/admin-icons.mjs ./package
 *
 * Only the icons that are used get in: the names in lib/mfc/icons.ts, and those
 * listed below. Run it again after adding one.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const set = process.argv[2]
if (!set) { console.error('Say where @phosphor-icons/core is unpacked'); process.exit(1) }

/**
 * What the screens and the menus draw. Things are solid black pictures; signs
 * (arrows, plus, a tick) have nothing to fill and are bold lines.
 */
const ICONS = {
  bold: [
    'plus', 'x', 'check', 'caret-up', 'caret-down', 'caret-left', 'caret-right', 'arrow-up', 'arrow-down', 'arrow-right', 'arrow-up-right',
    'arrows-down-up', 'magnifying-glass', 'download-simple', 'upload-simple', 'arrow-u-up-left', 'arrow-clockwise', 'link-simple', 'dots-three', 'dots-six-vertical', 'sign-out',
  ],
  fill: [
    'squares-four', 'receipt', 'tag', 'telegram-logo', 'check-circle', 'warning-circle', 'warning', 'lock-simple', 'archive', 'trash', 'note-pencil',
    'calendar-blank', 'backspace', 'credit-card', 'money', 'bank', 'currency-btc', 'paper-plane-tilt', 'chat-circle-text', 'list-bullets', 'chart-bar', 'briefcase', 'image', 'handshake', 'globe-hemisphere-west', 'hash', 'users-three', 'quotes',
    'article', 'envelope-simple', 'clipboard-text', 'student', 'vault', 'piggy-bank', 'gear-six', 'sun', 'moon', 'bell', 'star', 'repeat', 'currency-circle-dollar', 'eye', 'phone', 'user', 'question', 'palette', 'megaphone', 'eye-slash', 'minus', 'map-pin',
    'list-magnifying-glass', 'browsers', 'sparkle', 'code', 'robot', 'file-text', 'magic-wand',
  ],
}

const read = (weight, name) => fs.readFileSync(path.join(set, 'assets', weight, `${name}-${weight}.svg`), 'utf8')
const path1 = (weight, name) => {
  const svg = read(weight, name)
  const other = svg.replace(/<\/?svg[^>]*>|<path[^>]*\/>/g, '').trim()
  if (other) throw new Error(`${name}: more than paths in it: ${other.slice(0, 80)}`)
  return [...svg.matchAll(/<path[^>]* d="([^"]+)"/g)].map((m) => m[1]).join('')
}

const choices = fs.readFileSync(path.join(root, 'lib/mfc/icons.ts'), 'utf8')
const names = [...new Set([...choices.matchAll(/^\s+i\('[^']+', '([^']+)'/gm)].map((m) => m[1]).concat('question'))]

const write = (file, about, decl, rows) => {
  const out = path.join(root, file)
  fs.writeFileSync(out, [
    '/* eslint-disable */',
    '// Made by scripts/admin-icons.mjs: do not edit by hand.',
    '// Phosphor Icons, MIT License, Copyright (c) 2023 Phosphor Icons — https://phosphoricons.com',
    '',
    `/** ${about} */`,
    `export const ${decl} = {`,
    ...rows,
    decl.includes(':') ? '}' : '} as const',
    '',
  ].join('\n'))
  console.log(`${file}: ${rows.length} icons, ${Math.round(fs.statSync(out).size / 1024)} KB`)
}
write('components/admin/finance/mfc/glyphs.ts', 'Category pictures, solid, on a 256 grid.', 'GLYPHS: Record<string, string>',
  names.map((n) => `  '${n}': '${path1('fill', n)}',`))
write('components/admin/icons.ts', 'Things are solid, signs are bold lines; both on a 256 grid.', 'ICONS',
  Object.entries(ICONS).flatMap(([w, list]) => list.map((n) => `  '${n}': '${path1(w, n)}',`)))
