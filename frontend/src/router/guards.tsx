import { useEffect, type ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { fetchMe } from '@/api/admin'
import { useAuthStore } from '@/stores/authStore'

/** 관리자 화면에만 거는 로그인 가드 (실제 보호는 서버 세션) */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const { email, checked, setEmail } = useAuthStore()
  const location = useLocation()
  useEffect(() => {
    if (!checked) fetchMe().then((m) => setEmail(m.email)).catch(() => setEmail(null))
  }, [checked, setEmail])
  if (!checked) return <div className="bg-admin min-h-dvh" aria-busy="true" />
  if (!email) return <Navigate to={`/admin/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />
  return <>{children}</>
}
