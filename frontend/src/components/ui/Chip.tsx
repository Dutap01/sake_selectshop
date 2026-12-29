import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '@/utils/cn'

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean
  count?: number
  /** dark = 고객 화면, light = 관리자 화면 */
  tone?: 'dark' | 'light'
  size?: 'sm' | 'md'
  children: ReactNode
}

/** 선택 칩. 고객 화면: 골드 테두리, 선택 시 골드 바탕 */
export function Chip({ selected, count, tone = 'dark', size = 'md', className, children, ...rest }: Props) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full border transition-colors disabled:opacity-35',
        size === 'md' ? 'h-11 px-4 text-[15px]' : 'h-9 px-3 text-sm',
        tone === 'dark'
          ? selected
            ? 'border-gold bg-gold font-medium text-bg'
            : 'border-line-strong text-ink hover:border-gold/70'
          : selected
            ? 'border-primary bg-primary text-white'
            : 'border-admin-line bg-white/70 text-primary hover:border-gold-deep/50',
        className,
      )}
      {...rest}
    >
      {children}
      {count !== undefined && (
        <span className={cn('text-[13px]', selected ? 'opacity-70' : tone === 'dark' ? 'text-ink-sub' : 'text-admin-sub')}>{count}</span>
      )}
    </button>
  )
}

/** 읽기 전용 골드 칩 (어울리는 음식 · 이유 칩) */
export function GoldTag({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex h-8 items-center rounded-full border border-gold/60 px-3 text-[13px] text-gold', className)}>
      {children}
    </span>
  )
}
