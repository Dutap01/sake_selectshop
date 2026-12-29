import { useSyncExternalStore } from 'react'
import { MOBILE_QUERY } from '@/stores/modeStore'

const subscribers = new Map<string, (cb: () => void) => () => void>()

function subscribe(query: string) {
  const cached = subscribers.get(query)
  if (cached) return cached
  const fn = (cb: () => void) => {
    const m = window.matchMedia(query)
    m.addEventListener('change', cb)
    return () => m.removeEventListener('change', cb)
  }
  subscribers.set(query, fn)
  return fn
}

export function useMedia(query: string): boolean {
  return useSyncExternalStore(subscribe(query), () => window.matchMedia(query).matches, () => false)
}

/** 폭 600px 이하 = 모바일 레이아웃 */
export function useIsMobile(): boolean {
  return useMedia(MOBILE_QUERY)
}
