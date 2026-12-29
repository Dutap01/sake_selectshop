import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '@/utils/cn'

/** 관리자 카드: 흰색 반투명, 반경 20px, 부드러운 그림자. 카드 안에는 그라데이션을 쓰지 않는다 */
export function Card({ className, children, ...rest }: HTMLAttributes<HTMLDivElement> & { children: ReactNode }) {
  return (
    <div className={cn('rounded-card bg-white/82 shadow-card backdrop-blur-sm', className)} {...rest}>
      {children}
    </div>
  )
}

export function CardTitle({ children, action, className }: { children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-center justify-between gap-3', className)}>
      <h2 className="text-[15px] font-bold text-primary">{children}</h2>
      {action}
    </div>
  )
}
