import { test, expect } from '@playwright/test'
import { NextRequest } from 'next/server'
import { POST } from '../../app/api/finance/mfc/telegram/route'
import { listExpenses } from '../../lib/mfc/data'
import { siteDay } from '../../lib/stats/time'
import { writeStore } from '../../lib/store'
import { json, useFinanceSandbox } from './financeSandbox'

/**
 * The bot, from a message to an answer. What matters here: an expense is
 * either on the books or the person is told that it is not, and a message
 * delivered twice is recorded once. Telegram is answered for by the test.
 */

test.skip(({ isMobile }) => isMobile, 'no pages: once is enough')
const box = useFinanceSandbox()

const CHAT = 77
test.beforeEach(() => writeStore('mfc_telegram', { chatId: CHAT, secret: 's3cret', timeZone: 'Asia/Tashkent', seen: [] }))

let lastUpdate = 1000
const deliver = async (update: object, secret = 's3cret') => {
  const res = await POST(new NextRequest('http://localhost/api/finance/mfc/telegram', {
    method: 'POST',
    headers: { 'x-telegram-bot-api-secret-token': secret },
    body: JSON.stringify(update),
  }))
  return res.status
}
const message = (content: object | string, chat = CHAT, type = 'private') => {
  const id = ++lastUpdate
  return {
    update_id: id,
    message: { message_id: id, date: 1_798_000_000 + id, chat: { id: chat, type }, ...(typeof content === 'string' ? { text: content } : content) },
  }
}
const press = (data: string) => ({ update_id: ++lastUpdate, callback_query: { id: 'cb', data, message: { message_id: 5, chat: { id: CHAT, type: 'private' } } } })
const said = () => box.sent.filter((s) => s.method === 'sendMessage').map((s) => String(s.body.text))
const onTheBooks = async () => (await listExpenses()).map((e) => e.amount).sort((a, b) => a - b)

test('an expense is recorded and confirmed, and a second delivery changes nothing', async () => {
  const update = message('такси 25000')
  expect(await deliver(update)).toBe(200)
  expect(await deliver(update)).toBe(200)
  expect(await onTheBooks()).toEqual([25000])
  expect(said()).toHaveLength(1)
  expect(said()[0]).toContain('✅')

  // Even when the note that it was handled has been lost.
  await writeStore('mfc_telegram', { chatId: CHAT, secret: 's3cret', timeZone: 'Asia/Tashkent', seen: [] })
  expect(await deliver(update)).toBe(200)
  expect(await onTheBooks()).toEqual([25000])
})

test('an expense that could not be saved is said to be lost, and can be sent again', async () => {
  box.breakWrites('mfc_expenses')
  expect(await deliver(message('такси 25000'))).toBe(200)
  expect(said()).toHaveLength(1)
  expect(said()[0]).toContain('Не записалось')
  expect(await onTheBooks(), 'nothing pretends to be saved').toEqual([])

  box.repairWrites('mfc_expenses')
  await deliver(message('такси 25000'))
  expect(await onTheBooks()).toEqual([25000])
  expect(box.stored<unknown[]>('mfc_expenses')).toHaveLength(1)
})

test('an answer that did not get through is given on the next delivery', async () => {
  const update = message('такси 25000')
  box.telegram = () => json({ ok: false }, 502)
  expect(await deliver(update)).toBe(503)
  box.telegram = () => json({ ok: true, result: {} })
  expect(await deliver(update)).toBe(200)
  expect(await onTheBooks()).toEqual([25000])
  expect(said()).toHaveLength(1)
  expect(said()[0]).toContain('✅')
})

test('a refusal that would be repeated does not bring the message back for ever', async () => {
  box.telegram = () => json({ ok: false, description: 'bot was blocked' }, 403)
  expect(await deliver(message('такси 25000'))).toBe(200)
  expect(await onTheBooks()).toEqual([25000])
})

test('several expenses are recorded together, and what was not understood is named', async () => {
  await deliver(message('такси 25000\nобед 40000\n31.02 кино 90000'))
  expect(await onTheBooks()).toEqual([25000, 40000])
  expect(said()).toHaveLength(3)
  expect(said()[2]).toContain('31.02 кино 90000')
  expect(said()[2]).toContain('Такой даты нет')

  box.sent.length = 0
  await deliver(message(Array.from({ length: 8 }, (_, i) => `такси ${i + 1}0000`).join('\n')))
  expect(await onTheBooks()).toHaveLength(10)
  expect(said(), 'a long list gets one answer').toHaveLength(1)
  expect(said()[0]).toContain('Записано трат: 8')
})

test('the words under a photo are read; a photo without any is answered', async () => {
  await deliver(message({ photo: [], caption: 'обед 40000' }))
  expect(await onTheBooks()).toEqual([40000])
  await deliver(message({ voice: {} }))
  expect(said()[1]).toContain('только текст')
  await deliver(message({ photo: [], media_group_id: '1' }))
  expect(said(), 'the other photos of an album are passed over').toHaveLength(2)
})

test('an unclear sum is asked about and not recorded', async () => {
  await deliver(message('кофе 15'))
  await deliver(message('такси 25000 обед 40000'))
  expect(await onTheBooks()).toEqual([])
  expect(said()[0]).toContain('15к')
  expect(said()[1]).toContain('Не понял, где сумма')
})

test('/undo takes one expense, however many times it is delivered', async () => {
  await deliver(message('такси 25000'))
  await deliver(message('обед 40000'))
  const undo = message('/undo')
  await deliver(undo)
  await deliver(undo)
  expect(await onTheBooks()).toEqual([25000])
})

test('a foreign price takes the bank\'s rate, or stays open while the bank is silent', async () => {
  const today = siteDay()
  await deliver(message('20$ подписка'))
  expect((await listExpenses())[0].fxRate).toBeUndefined()
  box.bank[today] = { published: today, usd: 13_000 }
  await deliver(message('30$ подписка'))
  expect((await listExpenses()).find((e) => e.amount === 30)).toMatchObject({ fxRate: 13_000, fxDate: today })
})

test('a category button files the expense and teaches the word', async () => {
  await deliver(message('шаверма 30000'))
  const [row] = await listExpenses()
  expect(row.categoryId).toBeNull()
  await deliver(press(`c:${row.id.slice(0, 8)}:seed-cafe-dining`))
  expect((await listExpenses())[0].categoryId).toBe('seed-cafe-dining')
  await deliver(message('шаверма 35000'))
  expect((await listExpenses()).find((e) => e.amount === 35000)?.categoryId).toBe('seed-cafe-dining')

  await deliver(press(`d:${row.id.slice(0, 8)}`))
  expect(await onTheBooks()).toEqual([35000])
})

test('nobody else is listened to', async () => {
  expect(await deliver(message('такси 25000'), 'wrong')).toBe(401)
  await deliver(message('такси 25000', 78))
  await deliver(message('такси 25000', CHAT, 'group'))
  expect(await onTheBooks()).toEqual([])
  expect(box.sent).toEqual([])
})
