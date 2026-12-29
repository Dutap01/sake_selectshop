import { create } from 'zustand'

/** 관리자 로그인 상태 (계정 1개). 실제 보호는 서버 세션이 한다 */
interface AuthState {
  email: string | null
  checked: boolean
  setEmail: (email: string | null) => void
}

export const useAuthStore = create<AuthState>()((set) => ({
  email: null,
  checked: false,
  setEmail: (email) => set({ email, checked: true }),
}))
