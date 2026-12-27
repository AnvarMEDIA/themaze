/**
 * "13+ years of experience" → "Founder's experience since 2013".
 *
 * The studio was founded in 2019, so the number under the homepage's first
 * screen contradicts the paragraph above it. The number is not in the code:
 * it is stored with the others edited in Admin → Numbers (key `homestats`).
 *
 *   npx tsx scripts/founder-experience.ts                    what would change; writes nothing
 *   npx tsx scripts/founder-experience.ts --apply            saves a copy of the numbers, then changes one
 *   npx tsx scripts/founder-experience.ts --rollback <file>  puts that copy back
 *
 * It works on the store the environment points at: the production Blob store
 * when BLOB_READ_WRITE_TOKEN is set, else data/homestats.json here. The same
 * change can be made by hand in Admin → Numbers → "Опыт".
 */
import fs from 'node:fs'
import { getHomeStats, saveHomeStats } from '../lib/homeStatsStore'
import { HomeStatsSchema } from '../lib/validation'
import type { HomeStat, HomeStats } from '../lib/homeStats'

const NEXT: Pick<HomeStat, 'value' | 'suffix' | 'labelEn' | 'labelRu' | 'labelUz'> = {
  value:   2013,
  suffix:  '',
  labelEn: 'Founder’s experience since 2013',
  labelRu: 'Опыт основателя с 2013 года',
  labelUz: 'Asoschining 2013-yildan beri tajribasi',
}

const show = (s?: HomeStat) => s
  ? `${s.value}${s.suffix} | RU: ${s.labelRu} | EN: ${s.labelEn} | UZ: ${s.labelUz ?? '(по умолчанию)'}`
  : '(нет)'
const years = (d: HomeStats) => d.stats.find((s) => s.id === 'years')

async function main() {
  const [mode, file] = process.argv.slice(2)
  const where = process.env.POSTGRES_URL ? 'Postgres' : process.env.BLOB_READ_WRITE_TOKEN ? 'Vercel Blob' : 'data/homestats.json (локально)'
  console.log(`Хранилище: ${where}`)

  // Strict: a store that cannot be read stops the script, rather than having
  // the default numbers written over the real ones.
  const now = await getHomeStats({ strict: true })

  if (mode === '--rollback') {
    if (!file) throw new Error('Укажите файл с копией: --rollback <file>')
    const back = HomeStatsSchema.parse(JSON.parse(fs.readFileSync(file, 'utf-8')))
    console.log(`Сейчас:  ${show(years(now))}\nВернётся: ${show(years(back))}`)
    await saveHomeStats(back)
    console.log('Готово: цифры возвращены.')
    return
  }

  const next: HomeStats = { stats: now.stats.map((s) => (s.id === 'years' ? { ...s, ...NEXT } : s)) }
  HomeStatsSchema.parse(next)
  console.log(`Было:  ${show(years(now))}\nСтанет: ${show(years(next))}`)

  if (mode !== '--apply') {
    console.log('Пробный запуск: ничего не записано. Записать: --apply')
    return
  }
  const copy = `homestats-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.json`
  fs.writeFileSync(copy, JSON.stringify(now, null, 2))
  await saveHomeStats(next)
  console.log(`Готово. Прежние цифры: ${copy}\nВернуть: npx tsx scripts/founder-experience.ts --rollback ${copy}`)
}

main().catch((err) => { console.error(err instanceof Error ? err.message : err); process.exit(1) })
