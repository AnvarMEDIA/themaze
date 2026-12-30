/**
 * The words a category answers to in a message to the bot, kept in one field.
 *
 * One to a line, so that a keyword can be a phrase: "день рождения" is a gift,
 * "день" is not. Lists from before that used spaces and commas alike to end a
 * word, and are still read that way.
 *
 * Pure and client-safe.
 */

/** ё→е and one kind of apostrophe, so "Кафе" matches "кафе" and "so'm" "soʻm". */
export function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[’ʻ`´]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
}

/** The one phrase the starting lists have in them, separated by nothing but spaces. */
const OLD_PHRASE = 'день рождения'

const listOf = (parts: string[]) => [...new Set(parts.map(norm).filter(Boolean))]

/** The keywords in a stored field. */
export function keywordList(stored: string | undefined): string[] {
  const raw = stored ?? ''
  if (raw.includes('\n')) return listOf(raw.split('\n'))
  const [before, ...after] = norm(raw).split(OLD_PHRASE)
  const words = [before, ...after].join(' ').split(/[,;\s]+/)
  return listOf(after.length ? [...words, OLD_PHRASE] : words)
}

/** The keywords in what a person typed: commas and new lines end one, spaces only when there are none. */
export function typedKeywords(text: string): string[] {
  return /[,;\n]/.test(text) ? listOf(text.split(/[,;\n]+/)) : keywordList(text)
}

/** A list as it is stored. */
export const storedKeywords = (list: string[]): string => list.map((w) => `${w}\n`).join('')
