import type { ReactNode } from 'react'
import { cn } from '@/utils/cn'
import { Icon } from './Icon'

/** 데이터 영역 3가지 상태: 로딩(스켈레톤) · 빈 상태 · 오류 */
export function Skeleton({ className, tone = 'dark' }: { className?: string; tone?: 'dark' | 'light' }) {
  return <div className={cn(tone === 'dark' ? 'skeleton' : 'skeleton-light', 'rounded-lg', className)} />
}

export function EmptyState({ title, desc, action, tone = 'dark', className }: {
  title: string; desc?: string; action?: ReactNode; tone?: 'dark' | 'light'; className?: string
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-14 text-center', className)}>
      <p className={cn('font-serif text-lg', tone === 'dark' ? 'text-ink' : 'text-primary')}>{title}</p>
      {desc && <p className={cn('mt-2 text-sm', tone === 'dark' ? 'text-ink-sub' : 'text-admin-sub')}>{desc}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function ErrorState({ message, onRetry, tone = 'dark', className }: {
  message: string; onRetry?: () => void; tone?: 'dark' | 'light'; className?: string
}) {
  return (
    <div role="alert" className={cn('flex flex-col items-center justify-center px-6 py-14 text-center', className)}>
      <Icon name="info" size={28} className={tone === 'dark' ? 'text-gold' : 'text-warn'} />
      <p className={cn('mt-3 text-[15px]', tone === 'dark' ? 'text-ink' : 'text-primary')}>{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry}
          className={cn('mt-5 inline-flex h-11 items-center gap-2 rounded-full border px-5 text-sm',
            tone === 'dark' ? 'border-gold text-gold' : 'border-primary text-primary')}>
          <Icon name="refresh" size={16} /> 다시 시도
        </button>
      )}
    </div>
  )
}
