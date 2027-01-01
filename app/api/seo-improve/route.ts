import Anthropic from '@anthropic-ai/sdk'
import { NextRequest, NextResponse } from 'next/server'
import { adminText } from '@/lib/admin/lang.server'
import { getAdminSession } from '@/lib/auth'
import { clientIp, rateLimitAsync } from '@/lib/rateLimit'
import { AskSchema, writeSeo } from '@/lib/seoWriter'

export const dynamic = 'force-dynamic'
/** Questions in three languages take the longest, half a minute or so. */
export const maxDuration = 60

/**
 * One page for the button "Improve SEO" (/login/seo): what it says goes in,
 * proposals come out. Saves nothing. `noKey` tells the panel to carry on with
 * what it can do by itself.
 */
export async function POST(req: NextRequest) {
  const no = (status: number, en: string, ru: string, more: object = {}) => NextResponse.json({ error: adminText(en, ru), ...more }, { status })

  if (!(await getAdminSession())) return no(401, 'You have been signed out. Sign in again.', 'Сессия закончилась. Войдите заново.')
  // Twenty-five pages a press; two presses in a row are fine, a runaway screen is not.
  const rl = await rateLimitAsync(`seo-improve:${clientIp(req)}`, { limit: 80, windowMs: 5 * 60 * 1000 })
  if (!rl.success) return no(429, 'Too many requests. Wait a couple of minutes.', 'Слишком много запросов, подождите пару минут.')

  const asked = AskSchema.safeParse(await req.json().catch(() => null))
  if (!asked.success) return no(400, 'The request is wrong', 'Неверный запрос')

  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) return no(503, 'Claude is not connected: ANTHROPIC_API_KEY is missing.', 'Claude не подключён: нет ANTHROPIC_API_KEY.', { noKey: true })

  try {
    // No second try of its own: the page's whole minute is for one answer, and the panel offers to repeat.
    return NextResponse.json(await writeSeo(new Anthropic({ apiKey, timeout: 55_000, maxRetries: 0 }), asked.data))
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return no(429, 'Claude is busy. Try again in a minute.', 'Claude сейчас перегружен. Попробуйте через минуту.')
    if (err instanceof Anthropic.APIError) {
      console.error('[seo-improve]', err.status, err.message)
      return no(502, `Claude answered with an error (${err.status ?? 'no answer'})`, `Claude ответил ошибкой (${err.status ?? 'нет ответа'})`)
    }
    console.error('[seo-improve]', err)
    return no(502, 'Could not write the texts', 'Не удалось написать тексты')
  }
}
