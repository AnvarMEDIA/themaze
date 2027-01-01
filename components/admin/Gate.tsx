'use client'

import type { ReactNode } from 'react'
import { Star } from './AdminShell'
import { LangSwitch } from './lang'
import { ThemeSwitch } from './theme'

/** The two screens in front of a lock: the panel's own and the one of Finance. */
export function Gate({ title, text, children }: { title: string; text: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-adm-page">
      <div className="flex h-16 shrink-0 items-center gap-2 px-3 sm:px-4">
        <span className="flex items-center gap-2.5 pl-1 text-[17px] font-light text-adm-ink"><Star />MAZE</span>
        <span className="ml-auto flex items-center gap-2"><LangSwitch /><ThemeSwitch /></span>
      </div>
      <div className="flex flex-1 items-center justify-center px-3 pb-20 pt-4">
        <div className="adm-glow w-full max-w-[420px] rounded-adm-lg bg-adm-panel p-5 sm:p-7">
          <h1 className="text-[28px] font-light leading-tight tracking-[-0.02em] text-adm-ink">{title}</h1>
          <p className="mb-6 mt-1.5 text-[14px] leading-snug text-adm-dim">{text}</p>
          {children}
        </div>
      </div>
    </div>
  )
}
