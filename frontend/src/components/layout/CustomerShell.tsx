import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { fetchBoot } from '@/api/products'
import { isKiosk, useModeStore } from '@/stores/modeStore'
import { Icon } from '@/components/ui/Icon'
import { SearchPanel } from '@/components/search/SearchPanel'
import { StaffOverlay } from '@/views/customer/StaffView'
import { SpecLink } from './SpecLink'
import { cn } from '@/utils/cn'
import { parseSearch, TABS, type Tab } from '@/utils/search'
import { useIsMobile } from '@/utils/useMedia'

/** 조건 검색 패널 열기 (상단 바 버튼 · 목록 제목 옆 버튼이 같은 패널을 연다) */
interface ShellApi {
  openSearch: (anchor: HTMLElement) => void
  closeSearch: () => void
  searchOpen: boolean
}

const ShellContext = createContext<ShellApi>({ openSearch: () => {}, closeSearch: () => {}, searchOpen: false })
export const useShell = () => useContext(ShellContext)

export function useBoot() {
  const version = useModeStore((s) => s.version)
  return useQuery({ queryKey: ['boot', version], queryFn: fetchBoot, staleTime: 60_000 })
}

/** 탭을 누르면 홈의 목록(#all)으로 내려간다. 조건은 해제된다 */
export function tabHref(tab: Tab): string {
  return (tab === 'all' ? '/' : `/?tab=${tab}`) + '#all'
}

/**
 * 고객 화면 틀: 상단 바(스크롤해도 고정) · 하단 바(직원 모드) · 조건 검색 패널 · 직원 모드 오버레이 · iPad 자동 초기화.
 * variant: main = 홈 · 목록, detail = 상세(‹ 뒤로 · 로고 · 사케 추천받기), simple = 설문 · 결과
 */
export function CustomerShell({ children, variant = 'main', backLabel, onBack }: {
  children: ReactNode; variant?: 'main' | 'detail' | 'simple'; backLabel?: string; onBack?: () => void
}) {
  const boot = useBoot()
  const navigate = useNavigate()
  const location = useLocation()
  const mobile = useIsMobile()
  const viaQr = useModeStore((s) => s.viaQr)
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const [staffOpen, setStaffOpen] = useState(false)
  const searchBtn = useRef<HTMLButtonElement>(null)

  const openSearch = useCallback((el: HTMLElement) => setAnchor((cur) => (cur === el ? null : el)), [])
  const closeSearch = useCallback(() => setAnchor(null), [])

  // 사진 칸 배경색 (환경설정 4종)
  useEffect(() => {
    if (boot.data?.photoBg) document.documentElement.style.setProperty('--color-photo', boot.data.photoBg)
  }, [boot.data?.photoBg])

  // 매장 iPad 자동 초기화: N초 무입력 → 홈
  const idle = boot.data?.idleReset && !mobile && !viaQr ? boot.data.idleSeconds : 0
  useEffect(() => {
    if (!idle) return
    let timer = 0
    const reset = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        setAnchor(null)
        setStaffOpen(false)
        navigate('/')
        window.scrollTo({ top: 0 })
      }, idle * 1000)
    }
    const events = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }))
    reset()
    return () => {
      window.clearTimeout(timer)
      events.forEach((e) => window.removeEventListener(e, reset))
    }
  }, [idle, navigate])

  // 페이지 이동 시 패널 닫기
  useEffect(() => setAnchor(null), [location.pathname])

  const goHomeTop = () => {
    if (location.pathname === '/' && !location.search && !location.hash) window.scrollTo({ top: 0, behavior: 'smooth' })
    else navigate('/')
  }

  const current = parseSearch(new URLSearchParams(location.search))
  const onHomeList = location.pathname === '/' && (location.hash === '#all' || !!location.search)
  const showStaff = !mobile && !viaQr && isKiosk()
  const storeName = boot.data?.storeName ?? '사케 셀렉트'

  const logo = (
    <button type="button" onClick={goHomeTop} className="flex shrink-0 flex-col items-start leading-none" aria-label={`${storeName} 홈`}>
      <span className="text-[10px] tracking-[0.32em] text-gold">SAKE SELECT</span>
      <span className="mt-1 font-serif text-[19px] font-semibold text-ink">{storeName}</span>
    </button>
  )

  const recommendBtn = (
    <Link to={mobile ? '/find' : '/#find'} className="inline-flex h-11 shrink-0 items-center px-1 text-[15px] font-medium text-gold hover:text-ink">
      추천받기
    </Link>
  )

  const tabs = TABS.map((t) => {
    const active = onHomeList && current.tab === t.key
    return (
      <Link key={t.key} to={tabHref(t.key)}
        className={cn('relative inline-flex h-11 shrink-0 items-center px-1 text-[15px] transition-colors',
          active ? 'text-ink' : 'text-ink-sub hover:text-ink')}>
        {t.label}
        <span className={cn('absolute inset-x-0 -bottom-px h-[2px] rounded-full bg-gold transition-opacity', active ? 'opacity-100' : 'opacity-0')} />
      </Link>
    )
  })

  const searchButton = (
    <button ref={searchBtn} type="button" onClick={(e) => openSearch(e.currentTarget)} aria-expanded={!!anchor}
      className={cn('inline-flex h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-[15px] transition-colors',
        anchor === searchBtn.current && anchor ? 'border-gold bg-gold text-bg' : 'border-gold/70 text-gold hover:bg-hover')}>
      <Icon name="sliders" size={18} /> 조건 검색
    </button>
  )

  return (
    <ShellContext.Provider value={{ openSearch, closeSearch, searchOpen: !!anchor }}>
      <div className="bg-page flex min-h-dvh flex-col text-ink">
        <header className="sticky top-0 z-40 border-b border-line bg-bg/92 backdrop-blur-md">
          {variant === 'main' ? (
            mobile ? (
              <div className="px-4">
                <div className="flex h-14 items-center">{logo}</div>
                <nav className="no-scrollbar -mx-4 flex items-center gap-5 overflow-x-auto px-4 pb-1" aria-label="메뉴">
                  {recommendBtn}
                  {tabs}
                  {searchButton}
                </nav>
              </div>
            ) : (
              <div className="mx-auto flex h-[76px] max-w-[1280px] items-center gap-8 px-8">
                {logo}
                <nav className="flex flex-1 items-center gap-7" aria-label="메뉴">
                  {recommendBtn}
                  <span className="h-4 w-px bg-line-strong" />
                  {tabs}
                </nav>
                {searchButton}
              </div>
            )
          ) : (
            <div className="mx-auto flex h-16 max-w-[1280px] items-center gap-4 px-4 pad:h-[76px] pad:px-8">
              <button type="button" onClick={onBack ?? (() => (window.history.length > 1 ? navigate(-1) : navigate('/')))}
                className="inline-flex h-11 shrink-0 items-center gap-1 pr-2 text-[15px] text-ink-sub hover:text-gold">
                <Icon name="back" size={20} /> {backLabel ?? '뒤로'}
              </button>
              <div className="flex flex-1 justify-center">{logo}</div>
              {variant === 'detail' ? (
                <Link to={mobile ? '/find' : '/#find'}
                  className="inline-flex h-11 shrink-0 items-center rounded-full border border-gold/70 px-4 text-[14px] text-gold hover:bg-hover pad:px-5 pad:text-[15px]">
                  사케 추천받기
                </Link>
              ) : (
                <Link to="/" className="inline-flex h-11 shrink-0 items-center px-2 text-[14px] text-ink-sub hover:text-gold">처음으로</Link>
              )}
            </div>
          )}
        </header>

        <main className="flex-1">{children}</main>

        <footer className="border-t border-line">
          <div className="mx-auto flex max-w-[1280px] flex-col gap-4 px-4 py-6 pad:flex-row pad:items-center pad:justify-between pad:px-8">
            <div>
              <p className="font-serif text-[15px] text-ink">{storeName}</p>
              <p className="mt-1 text-[13px] text-ink-sub">{boot.data?.mode.footer ?? ' '}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <SpecLink tone="dark" />
              {showStaff && (
                <button type="button" onClick={() => setStaffOpen(true)}
                  className="inline-flex h-11 items-center gap-2 self-start rounded-full border border-gold px-5 text-[14px] text-gold hover:bg-hover pad:self-auto">
                  <Icon name="lock" size={17} /> 직원 모드
                </button>
              )}
            </div>
          </div>
        </footer>
      </div>

      {anchor && <SearchPanel anchor={anchor} onClose={closeSearch} />}
      {staffOpen && <StaffOverlay currentLabel={boot.data?.mode.label} onClose={() => setStaffOpen(false)} />}
    </ShellContext.Provider>
  )
}
