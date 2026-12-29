import { useState } from 'react'
import { Outlet } from 'react-router'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'

/** 관리자 화면 틀: 사이드바(그라데이션) + 콘텐츠(크림 그라데이션 바탕) */
export function AdminShell() {
  const [menuOpen, setMenuOpen] = useState(false)
  return (
    <div className="bg-admin min-h-dvh text-primary">
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />
      <div className="lg:pl-[248px]">
        <Topbar onMenu={() => setMenuOpen(true)} />
        <main className="px-5 pb-16 pt-2 lg:px-9">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

/** 화면 제목 줄 */
export function PageHeader({ title, desc, actions }: { title: string; desc?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[26px] font-bold tracking-tight text-primary">{title}</h1>
        {desc && <p className="mt-1 text-[14px] text-admin-sub">{desc}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}
