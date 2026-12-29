import type { SaleStatus } from '@/types'
import { cn } from '@/utils/cn'

export const STATUS_LABEL: Record<SaleStatus, string> = {
  ON_SALE: '판매중',
  SOLD_OUT: 'SOLD OUT',
  RESTOCK_SOON: '재입고 예정',
  SEASON_END: '시즌 종료',
  HIDDEN: '비노출',
}

export const STATUS_ORDER: SaleStatus[] = ['ON_SALE', 'SOLD_OUT', 'RESTOCK_SOON', 'SEASON_END', 'HIDDEN']

/** 관리자 상태 표시 (SOLD OUT · 재고 부족은 빨강) */
export function StatusPill({ status, label, className }: { status: SaleStatus; label?: string; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-7 items-center whitespace-nowrap rounded-full px-2.5 text-[12px] font-medium',
        status === 'ON_SALE' && 'bg-primary text-white',
        status === 'SOLD_OUT' && 'bg-warn-bg text-warn',
        status === 'RESTOCK_SOON' && 'bg-gold/30 text-gold-deep',
        status === 'SEASON_END' && 'bg-cream text-admin-sub',
        status === 'HIDDEN' && 'bg-admin-line/60 text-admin-sub',
        className,
      )}
    >
      {label ?? STATUS_LABEL[status]}
    </span>
  )
}
