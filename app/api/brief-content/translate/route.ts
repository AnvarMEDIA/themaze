import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { z } from 'zod'
import { getAdminSession } from '@/lib/auth'
import { rateLimitAsync, clientIp } from '@/lib/rateLimit'
import { BRIEF_LANGS } from '@/lib/briefTexts'
import { TRANSLATE_LIMITS, TranslateError, translateBriefTexts } from '@/lib/translateBrief'
import { adminSay, adminText } from '@/lib/admin/lang.server'
import { problemText } from '@/lib/admin/problems'

export const dynamic = 'force-dynamic'
// A batch of texts takes a few seconds to translate, sometimes more.
export const maxDuration = 60

const Body = z.object({
  from:  z.enum(BRIEF_LANGS),
  to:    z.enum(BRIEF_LANGS),
  items: z.array(z.object({
    id:   z.string().min(1).max(120),
    text: z.string().trim().min(1).max(TRANSLATE_LIMITS.text),
  })).min(1).max(TRANSLATE_LIMITS.items),
}).refine((b) => b.from !== b.to, 'Pick two different languages')

/**
 * POST /api/brief-content/translate — the editor's "Translate" button: one
 * batch of the brief form's texts into the other language. Admin-only, and
 * capped, so a runaway page or a stolen session cannot run up the bill.
 */
export async function POST(req: NextRequest) {
  if (!(await getAdminSession())) return NextResponse.json({ error: adminText('You have been signed out. Sign in again.', 'Сессия закончилась. Войдите заново.') }, { status: 401 })

  const rl = await rateLimitAsync(`brief-translate:${clientIp(req)}`, { limit: 40, windowMs: 5 * 60_000 })
  if (!rl.success) return NextResponse.json({ error: adminText('Too many translations at once. Wait a few minutes.', 'Слишком много переводов сразу. Подождите пару минут.') }, { status: 429 })

  const parsed = Body.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: problemText(parsed.error.issues[0]?.message, adminSay()) }, { status: 400 })
  }

  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) return NextResponse.json({ error: adminText('Translation is not set up: ANTHROPIC_API_KEY is missing.', 'Перевод не настроен: нет ANTHROPIC_API_KEY.') }, { status: 503 })

  try {
    const items = await translateBriefTexts(new Anthropic({ apiKey }), parsed.data)
    return NextResponse.json({ items })
  } catch (err) {
    if (err instanceof TranslateError) return NextResponse.json({ error: adminText(...err.two) }, { status: 502 })
    if (err instanceof Anthropic.RateLimitError) {
      return NextResponse.json({ error: adminText('The translation service is busy. Try again in a minute.', 'Сервис перевода занят. Повторите через минуту.') }, { status: 503 })
    }
    if (err instanceof Anthropic.APIError) {
      console.error('[brief-translate]', err.status, err.message)
      return NextResponse.json({ error: adminText(`The translation service answered ${err.status ?? 'with an error'}.`, `Сервис перевода ответил ${err.status ?? 'ошибкой'}.`) }, { status: 502 })
    }
    console.error('[brief-translate]', err)
    return NextResponse.json({ error: adminText('Could not translate.', 'Не удалось перевести.') }, { status: 500 })
  }
}
