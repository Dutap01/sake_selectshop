import { useEffect } from 'react'
import { create } from 'zustand'
import { cn } from '@/utils/cn'

/** 안내 띠 (예: 직원 모드에서 가격 모드를 바꿨을 때) */
interface ToastState {
  message: string | null
  tone: 'dark' | 'light'
  key: number
  show: (message: string, tone?: 'dark' | 'light') => void
  hide: () => void
}

export const useToast = create<ToastState>()((set) => ({
  message: null,
  tone: 'dark',
  key: 0,
  show: (message, tone = 'dark') => set((s) => ({ message, tone, key: s.key + 1 })),
  hide: () => set({ message: null }),
}))

export function ToastHost() {
  const { message, tone, key, hide } = useToast()
  useEffect(() => {
    if (!message) return
    const t = setTimeout(hide, 3200)
    return () => clearTimeout(t)
  }, [message, key, hide])
  if (!message) return null
  return (
    <div className="pointer-events-none fixed inset-x-0 top-5 z-[80] flex justify-center px-4" role="status" aria-live="polite">
      <div key={key} className={cn('animate-rise rounded-full px-6 py-3 text-[15px] shadow-pop',
        tone === 'dark' ? 'border border-gold/70 bg-bg text-gold' : 'bg-primary text-white')}>
        {message}
      </div>
    </div>
  )
}
