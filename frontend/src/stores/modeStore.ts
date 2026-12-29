import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

/**
 * 가격 모드 · 직원 모드 (5-3, 5-4).
 * 모드는 서버가 준 불투명 토큰으로만 저장한다 (dine/retail 글자는 이 기기에 남지 않는다).
 *  - 매장 iPad: 직원 모드에서 고른 토큰을 저장 (새로고침해도 유지). 없으면 관리자 기본값
 *  - 휴대폰(QR): QR 마다 정해진 토큰을 저장. 다른 QR 을 찍으면 그 QR 의 모드로 바뀐다
 */
interface ModeState {
  token: string | null
  /** QR 로 들어온 기기 = 휴대폰. 직원 모드 버튼을 숨긴다 */
  viaQr: boolean
  /** 모드가 바뀔 때마다 1씩 늘어난다 (쿼리 키에 넣어 가격을 다시 불러온다) */
  version: number
  setFromStaff: (token: string) => void
  setFromQr: (token: string | null) => void
}

const safeStorage = createJSONStorage(() => {
  try {
    const k = '__sake_probe__'
    window.localStorage.setItem(k, '1')
    window.localStorage.removeItem(k)
    return window.localStorage
  } catch {
    const mem = new Map<string, string>()
    return {
      getItem: (key: string) => mem.get(key) ?? null,
      setItem: (key: string, value: string) => void mem.set(key, value),
      removeItem: (key: string) => void mem.delete(key),
    }
  }
})

export const useModeStore = create<ModeState>()(
  persist(
    (set) => ({
      token: null,
      viaQr: false,
      version: 0,
      setFromStaff: (token) => set((s) => ({ token, viaQr: false, version: s.version + 1 })),
      setFromQr: (token) => set((s) => ({ token, viaQr: true, version: s.version + 1 })),
    }),
    { name: 'sake-select-mode', storage: safeStorage, partialize: (s) => ({ token: s.token, viaQr: s.viaQr }) },
  ),
)

export const MOBILE_QUERY = '(max-width: 600px)'

export function isMobileWidth(): boolean {
  return typeof window !== 'undefined' && window.matchMedia(MOBILE_QUERY).matches
}

/** 매장 iPad 인가: QR 로 들어오지 않았고 화면이 600px 보다 넓다 */
export function isKiosk(): boolean {
  return !useModeStore.getState().viaQr && !isMobileWidth()
}
