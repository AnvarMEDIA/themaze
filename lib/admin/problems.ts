import type { Say } from './lang'

/**
 * What the checks of a form (lib/validation) say, in the panel's language.
 * The checks are written in English and shared with the public forms, so the
 * Russian is kept here, by the English sentence; one that is missing is shown
 * in English rather than not at all.
 */
const RU: Record<string, string> = {
  'Invalid data': 'Неверные данные',
  'Required': 'Не заполнено',
  'Must be a valid URL or empty': 'Нужна ссылка или пустое поле',
  'Every city needs a name': 'У каждого города должно быть название',
  'Every country needs a name': 'У каждой страны должно быть название',
  'Every number needs a caption': 'У каждого числа должна быть подпись',
  'Each place is listed once': 'Каждое место указывается один раз',
  'Invalid city id': 'Неверный код города',
  'Invalid country code': 'Неверный код страны',
  'Curly braces { } are not allowed': 'Фигурные скобки { } не подходят',
  'Fill in both languages': 'Заполните оба языка',
  'Show at least one service': 'Покажите хотя бы одну услугу',
  'Show at least one style': 'Покажите хотя бы один стиль',
  'Show at least one palette': 'Покажите хотя бы одну палитру',
  'A colour is #RRGGBB': 'Цвет пишется как #RRGGBB',
}

const PATTERNS: ReadonlyArray<[RegExp, (m: RegExpMatchArray) => string]> = [
  [/^([A-Z]{2}) is listed twice$/, (m) => `${m[1]} указана дважды`],
  [/^City id (\S+) is used twice$/, (m) => `Код города ${m[1]} использован дважды`],
  [/^Two (\w+) share an id$/, () => 'Два варианта с одним кодом'],
  [/at most (\d+) character/, (m) => `Не длиннее ${m[1]} знаков`],
  [/at least (\d+) character/, (m) => `Не короче ${m[1]} знаков`],
  [/at most (\d+) element/, (m) => `Не больше ${m[1]} строк`],
  [/at least (\d+) element/, (m) => `Нужно не меньше ${m[1]} строк`],
]

export function problemText(message: string | undefined, say: Say): string {
  const en = message ?? 'Invalid data'
  const known = RU[en]
  if (known) return say(en, known)
  for (const [shape, ru] of PATTERNS) {
    const m = en.match(shape)
    if (m) return say(en, ru(m))
  }
  return en
}
