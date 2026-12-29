import { cn } from '@/utils/cn'

export function ProgressBar({ value, max, className, tone = 'dark' }: { value: number; max: number; className?: string; tone?: 'dark' | 'light' }) {
  const pct = max <= 0 ? 0 : Math.min(100, (value / max) * 100)
  return (
    <div className={cn('h-1 w-full overflow-hidden rounded-full', tone === 'dark' ? 'bg-line' : 'bg-admin-line', className)}
      role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
      <div className={cn('h-full rounded-full transition-[width] duration-300', tone === 'dark' ? 'bg-gold' : 'bg-primary')} style={{ width: pct + '%' }} />
    </div>
  )
}
