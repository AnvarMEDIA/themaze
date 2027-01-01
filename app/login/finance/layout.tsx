import { BooksBar } from '@/components/admin/finance/BooksBar'
import { FinanceNav } from '@/components/admin/finance/FinanceNav'

export default function FinanceLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <FinanceNav />
      <BooksBar />
      {children}
    </div>
  )
}
