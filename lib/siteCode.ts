import type { Two } from './admin/lang'

/**
 * The code pasted into the panel's "Head & Body" screen, read before it is
 * saved and again before it is shown.
 *
 * A counter's snippet goes onto every page of the site, so a tag left open in
 * it, a stray `noindex` or a second canonical would spoil all of them at once.
 * Such code is not saved, and the message says which line and why. What the
 * scripts themselves do is not judged: that is for whoever pastes them.
 *
 * Client-safe: the screen checks as one types, the API checks again.
 */
export type CodePlace = 'head' | 'body'
export interface CodeProblem { line: number; says: Two }
export interface HeadElement { tag: string; attrs: Record<string, string | true>; inner?: string }

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr'])
/** Elements whose text is not HTML: read to their closing tag and left alone. */
const RAW = new Set(['script', 'style', 'textarea', 'iframe'])
const IN_HEAD = new Set(['meta', 'link', 'script', 'style', 'noscript'])
/** The page's own frame: there is one of each already. */
const FRAME = new Set(['html', 'head', 'body', 'base', 'title', 'frameset', 'plaintext'])
/** In SVG these are ordinary elements. */
const SVG_TITLE = 'title'

interface Tag { kind: 'open' | 'close'; name: string; at: number; end: number; attrs: Record<string, string | true>; selfClosed: boolean }
type Token = Tag | { kind: 'text'; at: number; text: string }

class Refused extends Error {
  constructor(readonly at: number, readonly says: Two) { super(says[0]) }
}

/** A tag from its `<`. Quotes hold any character, `>` included. */
function readTag(code: string, at: number): Tag {
  const m = /^<(\/?)([a-zA-Z][^\s/>]*)/.exec(code.slice(at, at + 80))!
  const attrs: Tag['attrs'] = {}
  let i = at + m[0].length, selfClosed = false
  for (;;) {
    while (i < code.length && /\s/.test(code[i])) i++
    if (i >= code.length) throw new Refused(at, [`The tag <${m[2]}> has no closing “>”`, `У тега <${m[2]}> нет закрывающей «>»`])
    if (code[i] === '>') { i++; break }
    if (code[i] === '/') { selfClosed = code[i + 1] === '>'; i++; continue }
    const name = /^[^\s=/>]+/.exec(code.slice(i, i + 200))?.[0] ?? code[i]
    i += name.length
    while (/\s/.test(code[i] ?? '')) i++
    if (code[i] !== '=') { attrs[name.toLowerCase()] = true; continue }
    i++
    while (/\s/.test(code[i] ?? '')) i++
    const quote = code[i]
    if (quote === '"' || quote === "'") {
      const close = code.indexOf(quote, i + 1)
      if (close < 0) throw new Refused(at, [`A quote is not closed in the tag <${m[2]}>`, `В теге <${m[2]}> не закрыта кавычка`])
      attrs[name.toLowerCase()] = code.slice(i + 1, close)
      i = close + 1
    } else {
      const value = /^[^\s>]*/.exec(code.slice(i))![0]
      attrs[name.toLowerCase()] = value
      i += value.length
    }
  }
  return { kind: m[1] ? 'close' : 'open', name: m[2].toLowerCase(), at, end: i, attrs, selfClosed }
}

function* read(code: string, place: CodePlace): Generator<Token & { inner?: string }> {
  let i = 0
  while (i < code.length) {
    const next = code.indexOf('<', i)
    const stop = next < 0 ? code.length : next
    if (code.slice(i, stop).trim()) yield { kind: 'text', at: i + code.slice(i, stop).search(/\S/), text: code.slice(i, stop) }
    if (next < 0) return
    i = next
    if (code.startsWith('<!--', i)) {
      const end = code.indexOf('-->', i + 4)
      if (end < 0) throw new Refused(i, ['A comment is not closed: there is no “-->”', 'Комментарий не закрыт: нет «-->»'])
      i = end + 3
      continue
    }
    if (!/^<\/?[a-zA-Z]/.test(code.slice(i, i + 3))) {
      if (code[i + 1] === '!' || code[i + 1] === '?') throw new Refused(i, ['<!DOCTYPE> and the like do not belong here', '<!DOCTYPE> и подобное здесь не нужно'])
      yield { kind: 'text', at: i, text: '<' }
      i++
      continue
    }
    const tag = readTag(code, i)
    i = tag.end
    if (tag.kind === 'open' && (RAW.has(tag.name) || (place === 'head' && tag.name === 'noscript'))) {
      const close = new RegExp(`</${tag.name}\\s*>`, 'i').exec(code.slice(i))
      if (!close) throw new Refused(tag.at, [`The tag <${tag.name}> is not closed: there is no </${tag.name}>`, `Тег <${tag.name}> не закрыт: нет </${tag.name}>`])
      yield { ...tag, inner: code.slice(i, i + close.index) }
      i += close.index + close[0].length
      continue
    }
    yield tag
  }
}

const value = (tag: Tag, name: string) => (typeof tag.attrs[name] === 'string' ? (tag.attrs[name] as string).trim().toLowerCase() : '')

/** What would quietly break the site for search, or take visitors away from it. */
function harmful(tag: Tag): Two | null {
  if (tag.name === 'meta') {
    if (/^(robots|googlebot|yandex|bingbot)$/.test(value(tag, 'name'))) return ['This tag would tell search engines what to do with every page of the site, so it is not accepted', 'Этот тег управлял бы показом всех страниц сайта в поиске, поэтому он не принимается']
    if (value(tag, 'name') === 'viewport') return ['The site sets the viewport itself', 'Размер экрана (viewport) сайт задаёт сам']
    if (/^(refresh|content-security-policy)$/.test(value(tag, 'http-equiv'))) return ['This tag would change how every page opens, so it is not accepted', 'Этот тег изменил бы открытие всех страниц, поэтому он не принимается']
  }
  if (tag.name === 'link' && (/(^|\s)canonical(\s|$)/.test(value(tag, 'rel')) || 'hreflang' in tag.attrs)) return ['Each page already has its own canonical address and languages; one for all would remove the rest from search', 'У каждой страницы уже есть свой canonical и языки. Один на всех убрал бы остальные из поиска']
  return null
}

function walk(code: string, place: CodePlace): HeadElement[] {
  const found: HeadElement[] = []
  const open: Tag[] = []
  for (const token of read(code, place)) {
    if (token.kind === 'text') {
      if (place === 'head') throw new Refused(token.at, ['Plain text in Head: only tags belong here (script, meta, link, style, noscript)', 'В Head попал обычный текст: здесь нужны только теги script, meta, link, style и noscript'])
      continue
    }
    const inSvg = open.some((t) => t.name === 'svg')
    if (FRAME.has(token.name) && !(token.name === SVG_TITLE && inSvg)) {
      throw new Refused(token.at, token.name === 'title'
        ? ['Titles are written on the “Pages” screen', 'Заголовки страниц пишутся на экране «Страницы»']
        : [`The tag <${token.name}> is already on the page: paste what is inside it`, `Тег <${token.name}> на странице уже есть: вставьте только то, что внутри него`])
    }
    if (token.kind === 'close') {
      const last = open.pop()
      if (!last || last.name !== token.name) {
        throw new Refused(token.at, last
          ? [`</${token.name}> comes before <${last.name}> is closed`, `</${token.name}> стоит раньше, чем закрыт <${last.name}>`]
          : [`</${token.name}> closes nothing`, `</${token.name}> ничего не закрывает`])
      }
      continue
    }
    const bad = harmful(token)
    if (bad) throw new Refused(token.at, bad)
    if (place === 'head') {
      if (!IN_HEAD.has(token.name)) throw new Refused(token.at, [`<${token.name}> does not belong in Head: paste it into one of the Body fields`, `<${token.name}> не для Head: вставьте его в одно из полей Body`])
      const handler = Object.keys(token.attrs).find((a) => a.startsWith('on'))
      if (handler) throw new Refused(token.at, [`The attribute ${handler} does not work in Head: paste this code into a Body field`, `Атрибут ${handler} в Head не работает: вставьте этот код в поле Body`])
      found.push({ tag: token.name, attrs: token.attrs, ...(token.inner !== undefined ? { inner: token.inner } : {}) })
      continue
    }
    if (token.inner === undefined && !VOID.has(token.name) && !(token.selfClosed && inSvg)) open.push(token)
  }
  const left = open.pop()
  if (left) throw new Refused(left.at, [`The tag <${left.name}> is not closed: there is no </${left.name}>`, `Тег <${left.name}> не закрыт: нет </${left.name}>`])
  return found
}

/** The first thing that is wrong, or null. */
export function codeProblem(code: string, place: CodePlace): CodeProblem | null {
  try {
    walk(code, place)
    return null
  } catch (err) {
    if (!(err instanceof Refused)) throw err
    return { line: code.slice(0, err.at).split('\n').length, says: err.says }
  }
}

/** The elements of the Head code, for the layout to draw. None if it is not right. */
export function headElements(code: string): HeadElement[] {
  try { return walk(code, 'head') } catch { return [] }
}

/** What is allowed but is probably not meant. */
export function codeHints(code: string): Two[] {
  const hints: Two[] = []
  if (/googletagmanager\.com\/(gtm\.js|ns\.html)/i.test(code)) hints.push(['Google Tag Manager is on the site already. A second container counts every visit twice if it holds the same tags.', 'Google Tag Manager на сайте уже есть. Второй контейнер с теми же тегами посчитает каждый визит дважды.'])
  if (/mc\.yandex\.(ru|com)\/metrika/i.test(code)) hints.push(['Yandex Metrica is on the site already and waits for the visitor’s consent. From here it would start without asking.', 'Яндекс Метрика на сайте уже есть и ждёт согласия посетителя. Отсюда она запустится без вопроса.'])
  if (/\b(G|GTM|AW|UA)-X{3,}|YOUR[_-]?[A-Z_]*ID|XXXXXXX/i.test(code)) hints.push(['It looks like an example number was left in the code.', 'Похоже, в коде остался пример вместо вашего номера.'])
  return hints
}
