import { cn } from '@/utils/cn'

/**
 * 카드 배지. 우선순위(SOLD OUT → 재입고 예정 → 계절 한정/한정)는 서버가 정해 badge 문구로 내려준다.
 * 품절 표기는 "품절"이 아니라 "SOLD OUT".
 */
export function SoldOutBadge({ text, className }: { text: string | null | undefined; className?: string }) {
  if (!text) return null
  const soldOut = text === 'SOLD OUT'
  const restock = text.startsWith('재입고')
  return (
    <span
      className={cn(
        'inline-flex h-7 items-center rounded-full px-3 text-[12px] font-medium tracking-wide',
        soldOut ? 'bg-bg/90 text-ink ring-1 ring-ink/40' : restock ? 'bg-gold text-bg' : 'bg-bg/85 text-gold ring-1 ring-gold/60',
        className,
      )}
    >
      {text}
    </span>
  )
}
