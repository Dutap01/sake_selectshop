import { NavLink } from 'react-router'
import { ADMIN_NAV } from '@/router/navigation'
import { Icon } from '@/components/ui/Icon'
import { cn } from '@/utils/cn'

/** 관리자 사이드바: 선택 메뉴 = 밝은 바탕 + 왼쪽 골드 3px */
export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <>
      {open && <div className="fixed inset-0 z-40 bg-primary/40 lg:hidden" onClick={onClose} aria-hidden />}
      <aside className={cn('bg-sidebar fixed inset-y-0 left-0 z-50 flex w-[248px] flex-col transition-transform lg:translate-x-0',
        open ? 'translate-x-0' : '-translate-x-full')}>
        <div className="px-7 pb-6 pt-8">
          <p className="text-[10px] tracking-[0.32em] text-gold">SAKE SELECT</p>
          <p className="mt-1.5 font-serif text-[19px] font-semibold text-white">관리자</p>
        </div>
        <nav className="flex-1 overflow-y-auto pb-6">
          {ADMIN_NAV.map((g) => (
            <div key={g.group} className="mt-4">
              <p className="px-7 pb-2 text-[11px] tracking-[0.2em] text-gold/70">{g.group}</p>
              {g.items.map((it) =>
                it.disabled ? (
                  <span key={it.to} className="flex h-11 cursor-not-allowed items-center gap-3 px-7 text-[14px] text-white/30" title="확장 범위 (1차에서 만들지 않음)">
                    <Icon name={it.icon} size={18} /> {it.label}
                  </span>
                ) : (
                  <NavLink key={it.to} to={it.to} end={it.to === '/admin'} onClick={onClose}
                    className={({ isActive }) => cn('relative flex h-11 items-center gap-3 px-7 text-[14px] transition-colors',
                      isActive ? 'bg-white/12 font-medium text-white before:absolute before:inset-y-1.5 before:left-0 before:w-[3px] before:rounded-r before:bg-gold'
                        : 'text-white/65 hover:bg-white/5 hover:text-white')}>
                    <Icon name={it.icon} size={18} /> {it.label}
                  </NavLink>
                ),
              )}
            </div>
          ))}
        </nav>
        <a href="/" target="_blank" rel="noreferrer" className="mx-5 mb-6 flex h-11 items-center justify-center gap-2 rounded-full border border-gold/50 text-[13px] text-gold hover:bg-white/5">
          고객 화면 열기 <Icon name="arrow" size={15} />
        </a>
      </aside>
    </>
  )
}
