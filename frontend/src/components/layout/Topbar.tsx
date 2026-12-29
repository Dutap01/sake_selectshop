import { useNavigate } from 'react-router'
import { logout } from '@/api/admin'
import { useAuthStore } from '@/stores/authStore'
import { Icon } from '@/components/ui/Icon'

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const { email, setEmail } = useAuthStore()
  const navigate = useNavigate()
  const out = async () => {
    await logout().catch(() => {})
    setEmail(null)
    navigate('/admin/login')
  }
  return (
    <header className="flex h-16 items-center gap-3 px-5 lg:px-9">
      <button type="button" onClick={onMenu} className="flex h-11 w-11 items-center justify-center rounded-full text-primary lg:hidden" aria-label="메뉴 열기">
        <Icon name="bars" size={22} />
      </button>
      <div className="flex-1" />
      <span className="hidden text-[13px] text-admin-sub sm:inline">{email}</span>
      <button type="button" onClick={out} className="inline-flex h-11 items-center gap-1.5 rounded-full px-3 text-[14px] text-admin-sub hover:text-primary">
        <Icon name="logout" size={18} /> 로그아웃
      </button>
    </header>
  )
}
