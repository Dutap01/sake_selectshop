import { useEffect, type ReactNode } from 'react'
import { cn } from '@/utils/cn'

/** 관리자 확인 창 · 작은 모달 */
export function Dialog({ open, title, children, footer, onClose, wide }: {
  open: boolean; title: string; children: ReactNode; footer?: ReactNode; onClose: () => void; wide?: boolean
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-primary/40 p-4 animate-fade-in" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.stopPropagation()}
        className={cn('max-h-[90vh] w-full overflow-auto rounded-card bg-white p-6 shadow-pop animate-rise', wide ? 'max-w-2xl' : 'max-w-md')}>
        <h2 className="text-lg font-bold text-primary">{title}</h2>
        <div className="mt-4 text-[15px] text-primary">{children}</div>
        {footer && <div className="mt-6 flex justify-end gap-2">{footer}</div>}
      </div>
    </div>
  )
}
