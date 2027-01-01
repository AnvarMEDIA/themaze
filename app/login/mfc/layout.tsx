import { MfcAdding, MfcNav } from '@/components/admin/finance/mfc/MfcNav'

/**
 * MFC is its own section of the panel, alongside Finance rather than inside
 * it. The two answer different questions — the studio's books versus one
 * person's spending — and burying the second under a tab of the first meant
 * two rows of navigation to reach the screen used most often in a day.
 *
 * It still shares the finance vault: the same password unlocks both, and the
 * base currency and exchange rates come from the finance settings. The words
 * of the two are in one dictionary (lib/finance/i18n).
 */
export default function MfcLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <MfcAdding>
        <MfcNav />
        {children}
      </MfcAdding>
    </div>
  )
}
