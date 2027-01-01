'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useSpeak } from '@/components/admin/lang'
import { SITE_LOCALES } from '@/lib/locale'
import type { CheckResult } from '@/lib/seoCheck'
import { changeOf, count, plan, projectKey, projectPatch, proposalsOf, shorten, shutOut, takenTitles, undoOf, type Applied, type Job, type Proposal, type Written } from '@/lib/seoImprove'
import type { SeoOwn, SeoSettings } from '@/lib/seoSettings'
import type { Project } from '@/lib/types'
import { readPage } from './scan'
import { localePath } from './parts'

/** Pages written for at one press: about two minutes, and a bill nobody is surprised by. */
export const AT_ONCE = 25
const SIDE_BY_SIDE = 3
/** A page longer than this says nothing new by its end. */
const PAGE_ROOM = 7000

/** What is proposed and not applied yet. It waits in this browser until it is, or is thrown away. */
interface Kept { at: string; /** Jobs that have been written for, so "the rest" means the rest. */ done: string[]; list: Proposal[]; left: number }

const KEPT = 'maze_seo_improve', UNDO = 'maze_seo_undo'
const read = <T,>(key: string): T | null => { try { return JSON.parse(localStorage.getItem(key) ?? 'null') as T | null } catch { return null } }
const write = (key: string, value: unknown) => { try { if (value) localStorage.setItem(key, JSON.stringify(value)); else localStorage.removeItem(key) } catch { /* no room or not allowed: it lives until the page is left */ } }

const keyOf = (j: Job) => `${j.kind}|${j.target.path}`
const pathsOf = (jobs: readonly Job[]) => new Set(jobs.map((j) => j.target.path)).size

class Refused extends Error { constructor(message: string, readonly noKey = false) { super(message) } }

async function send<T>(url: string, init?: { method: string; body: unknown; signal?: AbortSignal }): Promise<T> {
  const res = await fetch(url, { cache: 'no-store', ...(init && { method: init.method, signal: init.signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(init.body) }) })
  const answer = await res.json().catch(() => null) as (T & { error?: string; noKey?: boolean }) | null
  if (!res.ok || !answer) throw new Refused(answer?.error ?? '', answer?.noKey)
  return answer
}

interface Stored { seo: SeoSettings; own: SeoOwn }

/** The button's work, step by step: check, write, apply, undo. Only `apply` and `undo` change the site. */
export function useImprove(check: () => Promise<CheckResult | null>) {
  const speak = useSpeak()
  const [kept, setKept] = useState<Kept | null>(null)
  const [undoable, setUndoable] = useState<Applied | null>(null)
  const [writing, setWriting] = useState<{ done: number; of: number } | null>(null)
  const [busy, setBusy] = useState<'check' | 'write' | 'apply' | 'undo' | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const stop = useRef<AbortController | null>(null)

  useEffect(() => { setKept(read(KEPT)); setUndoable(read(UNDO)); return () => stop.current?.abort() }, [])
  const keep = useCallback((next: Kept | null) => { setKept(next); write(KEPT, next) }, [])
  const says = useCallback((err: unknown) => (err instanceof Refused && err.message) || (err instanceof TypeError ? speak('No connection. Try again.', 'Нет связи. Попробуйте ещё раз.') : speak('Something went wrong. Try again.', 'Что-то пошло не так. Попробуйте ещё раз.')), [speak])

  /** One page: what it says goes to the writer, proposals come back. */
  const writeFor = async (job: Job, result: CheckResult, signal: AbortSignal): Promise<Proposal[]> => {
    const { path, name } = job.target
    const langs = job.kind === 'text' ? SITE_LOCALES.filter((l) => job.spots.some((s) => s.lang === l)) : job.langs
    const pages = (await Promise.all(langs.map(async (lang) => ({ lang, text: (await readPage(localePath(lang, path), signal)).slice(0, PAGE_ROOM) })))).filter((p) => p.text)
    if (!pages.length) throw new Refused(speak(`The page ${localePath(langs[0], path)} did not open`, `Страница ${localePath(langs[0], path)} не открылась`))
    const body = job.kind === 'text'
      ? { kind: 'text', path, name, pages, spots: job.spots, taken: takenTitles(result, path, langs) }
      : { kind: 'faq', path, pages, langs, given: job.given }
    return proposalsOf(job, await send<Written>('/api/seo-improve', { method: 'POST', body, signal }))
  }

  /** What cutting alone can do, for the day there is no writer. */
  const cutFor = (job: Job): Proposal[] => job.kind === 'faq' ? [] : proposalsOf(job, {
    kind: 'text',
    texts: job.spots.flatMap((s) => { const text = shorten(s); return text ? [{ lang: s.lang, field: s.field, text }] : [] }),
  })

  const work = async (result: CheckResult, before: Kept | null) => {
    const abort = new AbortController()
    stop.current = abort
    setBusy('write'); setProblem(null)
    try {
      const [{ seo, own }, projects] = await Promise.all([send<Stored>('/api/seo'), send<Project[]>('/api/portfolio')])
      const done = new Set(before?.done)
      const jobs = plan(result, seo, own, projects).filter((j) => !done.has(keyOf(j)))
      const pages = [...new Set(jobs.map((j) => j.target.path))]
      const now = jobs.filter((j) => pages.indexOf(j.target.path) < AT_ONCE)
      // The order of the plan, whoever answers first.
      const got = new Map<string, Proposal[]>()
      const closed = shutOut(seo.closedBots)
      const bots: Proposal[] = closed.length ? [{ kind: 'bots', id: 'bots', on: false, bots: closed }] : []
      const old = (before?.list ?? []).filter((p): p is Exclude<Proposal, { kind: 'bots' }> => p.kind !== 'bots')
      const show = () => keep({
        at: result.at, done: [...done],
        list: [...bots, ...old.filter((p) => !got.has(`${p.kind}|${p.target.path}`)), ...now.flatMap((j) => got.get(keyOf(j)) ?? [])],
        left: pathsOf(jobs.filter((j) => !done.has(keyOf(j)))),
      })
      show()
      setWriting({ done: 0, of: now.length })

      const queue = [...now]
      let noKey = false, failed: unknown = null, misses = 0
      const take = async () => {
        for (let job = queue.shift(); job && !abort.signal.aborted; job = queue.shift()) {
          const key = keyOf(job)
          try {
            got.set(key, noKey ? cutFor(job) : await writeFor(job, result, abort.signal))
            if (!noKey) done.add(key)
            misses = 0
          } catch (err) {
            if (abort.signal.aborted) return
            failed = err
            if (err instanceof Refused && err.noKey) { noKey = true; got.set(key, cutFor(job)) }
            // Three in a row: the trouble is not in the page, and the rest would fail too.
            else if (++misses === SIDE_BY_SIDE) queue.length = 0
          }
          show()
          setWriting((w) => w && { ...w, done: w.done + 1 })
        }
      }
      await Promise.all(Array.from({ length: SIDE_BY_SIDE }, take))
      if (failed && !abort.signal.aborted) {
        setProblem(noKey
          ? speak(`${says(failed)} Only what can be fixed by shortening is proposed.`, `${says(failed)} Предложено только то, что можно исправить сокращением.`)
          : speak(`Not every page is written for: ${says(failed)}`, `Написано не для всех страниц. ${says(failed)}`))
      }
    } catch (err) {
      if (!abort.signal.aborted) setProblem(says(err))
    } finally { if (stop.current === abort) { stop.current = null; setBusy(null); setWriting(null) } }
  }

  const start = async () => {
    setBusy('check'); setProblem(null)
    const result = await check()
    if (!result) { setBusy(null); return }
    await work(result, null)
  }

  const apply = async (): Promise<number> => {
    const chosen = (kept?.list ?? []).filter((p) => p.on)
    if (!kept || !chosen.length) return 0
    setBusy('apply'); setProblem(null)
    // What has reached the site so far: whatever breaks, the way back is complete.
    const applied: Applied = { at: new Date().toISOString(), pages: [], faq: [], bots: null, projects: [] }
    const gone = new Set<string>()
    try {
      const [{ seo, own }, projects] = await Promise.all([
        send<Stored>('/api/seo'),
        chosen.some((p) => p.kind === 'text' && p.target.project) ? send<Project[]>('/api/portfolio') : Promise.resolve([]),
      ])
      const next = changeOf(chosen, seo, own, projects, applied.at)
      if (Object.keys(next.change).length) await send('/api/seo', { method: 'PUT', body: next.change })
      Object.assign(applied, { pages: next.applied.pages, faq: next.applied.faq, bots: next.applied.bots })
      for (const p of chosen) if (p.kind !== 'text' || !p.target.project) gone.add(p.id)
      // One after another: all the projects are one file.
      for (const p of projects) {
        const texts = next.applied.projects.filter((t) => t.id === p.id)
        if (!texts.length) continue
        await send(`/api/portfolio/${p.id}`, { method: 'PATCH', body: projectPatch(p, texts.map((t) => ({ ...t, to: t.set }))) })
        applied.projects.push(...texts)
        for (const c of chosen) if (c.kind === 'text' && c.target.project === p.id) gone.add(c.id)
      }
    } catch (err) { setProblem(speak(`Not everything is applied: ${says(err)}`, `Применено не всё. ${says(err)}`)) }
    const n = count(applied)
    if (n) { setUndoable(applied); write(UNDO, applied) }
    keep({ ...kept, list: kept.list.filter((p) => !gone.has(p.id)) })
    setBusy(null)
    return n
  }

  const undo = async (): Promise<boolean> => {
    if (!undoable) return false
    setBusy('undo'); setProblem(null)
    let rest: Applied | null = undoable
    try {
      const change = undoOf(undoable, (await send<Stored>('/api/seo')).seo)
      if (Object.keys(change).length) await send('/api/seo', { method: 'PUT', body: change })
      rest = { ...undoable, pages: [], faq: [], bots: null }
      if (undoable.projects.length) {
        for (const p of await send<Project[]>('/api/portfolio')) {
          const texts = undoable.projects.filter((t) => t.id === p.id && (p[projectKey(t.field, t.lang)] ?? '') === t.set)
          if (texts.length) await send(`/api/portfolio/${p.id}`, { method: 'PATCH', body: projectPatch(p, texts.map((t) => ({ ...t, to: t.was }))) })
          rest = { ...rest, projects: rest.projects.filter((t) => t.id !== p.id) }
        }
      }
      rest = null
    } catch (err) { setProblem(speak(`Not everything is back: ${says(err)}`, `Вернулось не всё. ${says(err)}`)) }
    setUndoable(rest); write(UNDO, rest)
    setBusy(null)
    return rest === null
  }

  const edit = (id: string, change: (p: Proposal) => Proposal) => kept && keep({ ...kept, list: kept.list.map((p) => (p.id === id ? change(p) : p)) })
  const tick = (on: (p: Proposal) => boolean) => kept && keep({ ...kept, list: kept.list.map((p) => ({ ...p, on: on(p) })) })

  return {
    list: kept?.list ?? [], left: kept?.left ?? 0, ran: kept !== null, undoable, writing, busy, problem,
    start, more: (result: CheckResult) => work(result, kept), stop: () => stop.current?.abort(), clear: () => keep(null),
    apply, undo, edit, tick,
  }
}
