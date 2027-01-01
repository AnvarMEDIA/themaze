/** Where one sentence ends and the next begins, past a short abbreviation ("г. Ташкент"). */
const SENTENCE = /(?<=[\p{L}\p{N}»”")%]{3}[.!?…])\s+(?=[\p{Lu}«“"])/u

/**
 * A text written as one block, in paragraphs a screen can carry: its own line
 * breaks where it has them, else a new paragraph every few sentences. Not a
 * word of it changes.
 */
export function paragraphs(text: string, about = 300): string[] {
  const own = text.split(/\n\s*\n|\n/).map((p) => p.trim()).filter(Boolean)
  if (own.length !== 1) return own
  const out: string[] = []
  for (const sentence of own[0].split(SENTENCE)) {
    const last = out[out.length - 1]
    if (last !== undefined && last.length + sentence.length < about) out[out.length - 1] = `${last} ${sentence}`
    else out.push(sentence)
  }
  return out
}
