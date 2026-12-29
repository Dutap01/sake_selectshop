import { useEffect } from 'react'
import { Link, useLocation } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { fetchProducts } from '@/api/products'
import { fetchFlows } from '@/api/recommend'
import { useModeStore } from '@/stores/modeStore'
import { CustomerShell, tabHref, useBoot } from '@/components/layout/CustomerShell'
import { bottleImage } from '@/components/ui/Bottle'
import { Icon } from '@/components/ui/Icon'
import { SakeCard, SakeCardSkeleton } from '@/components/ui/SakeCard'
import { ErrorState, Skeleton } from '@/components/ui/States'
import { errorMessage } from '@/api/client'
import { emptySearch } from '@/utils/search'
import { useIsMobile } from '@/utils/useMedia'
import { ListSection } from './ListView'

/** 사케 찾기 3종 (취향 · 음식 · 선물) — 문구는 recommend.json 에서 온다 */
export const FLOW_ORDER = ['taste', 'food', 'gift'] as const

/**
 * 홈 (C-001): 첫 화면 문구(골드 영문 라벨 + 명조 큰 제목) + 대표 병 이미지,
 * 사케 찾기 3종, 이번 계절·한정 4종, 전체 사케 목록, 하단 바(직원 모드).
 */
export function HomeView() {
  const location = useLocation()
  const mobile = useIsMobile()
  const boot = useBoot()

  // 탭 · 추천받기 → 해당 영역으로 내려간다
  useEffect(() => {
    const st = location.state as { scroll?: boolean } | null
    if (st?.scroll === false) return
    const id = location.hash.replace('#', '')
    if (!id) return
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }, [location.key, location.hash, location.state])

  const title = boot.data?.homeTitle ?? ''
  return (
    <CustomerShell>
      <section className="mx-auto max-w-[1280px] px-4 pad:px-8">
        <div className="grid items-center gap-8 pb-10 pt-10 pad:grid-cols-[1.15fr_0.85fr] pad:pb-14 pad:pt-16">
          <div>
            {boot.isPending ? (
              <>
                <Skeleton className="h-4 w-40" />
                <Skeleton className="mt-6 h-12 w-4/5" />
                <Skeleton className="mt-3 h-12 w-3/5" />
              </>
            ) : (
              <>
                <p className="text-[13px] font-medium tracking-[0.34em] text-gold">{boot.data?.homeLabel}</p>
                <h1 className="mt-5 whitespace-pre-line font-serif text-[34px] leading-[1.3] text-ink pad:text-[52px]">{title}</h1>
                {boot.data?.homeSubtitle && <p className="mt-5 text-[16px] leading-relaxed text-ink-sub pad:text-[18px]">{boot.data.homeSubtitle}</p>}
              </>
            )}
            {mobile && (
              <Link to="/find" className="mt-8 inline-flex h-14 w-full items-center justify-center gap-2 rounded-full border border-gold text-[17px] text-gold active:bg-hover">
                사케 추천받기 <Icon name="arrow" size={20} />
              </Link>
            )}
          </div>
          {!mobile && (
            <div className="relative flex h-[440px] items-end justify-center">
              <div className="absolute bottom-0 h-[70%] w-[70%] rounded-full bg-[#45350E]/60 blur-3xl" aria-hidden />
              <img src={bottleImage} alt="" aria-hidden className="relative h-full w-auto drop-shadow-[0_30px_40px_rgba(0,0,0,0.5)]" />
            </div>
          )}
        </div>
      </section>

      {!mobile && <FinderCards />}
      <SeasonSection />
      <ListSection />
    </CustomerShell>
  )
}

/** 사케 찾기 카드 3종: 가는 선으로 구분, hover 밝은 갈색 */
function FinderCards() {
  const flows = useQuery({ queryKey: ['flows'], queryFn: fetchFlows, staleTime: Infinity })
  return (
    <section id="find" className="scroll-mt-24 border-y border-line">
      <div className="mx-auto grid max-w-[1280px] grid-cols-3 px-8">
        {flows.isPending
          ? Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="border-l border-line px-8 py-10 first:border-l-0"><Skeleton className="h-24" /></div>
            ))
          : flows.isError
            ? <div className="col-span-3"><ErrorState message={errorMessage(flows.error)} onRetry={() => flows.refetch()} /></div>
            : FLOW_ORDER.map((key, i) => {
                const f = flows.data!.find((x) => x.key === key)
                if (!f) return null
                return (
                  <Link key={key} to={`/find/${key}`}
                    className="group relative border-l border-line px-8 py-10 transition-colors first:border-l-0 hover:bg-hover">
                    <p className="text-[12px] tracking-[0.3em] text-gold">0{i + 1} · {f.label}</p>
                    <h2 className="mt-4 font-serif text-[22px] leading-snug text-ink">{f.title}</h2>
                    <p className="mt-2 text-[14px] text-ink-sub">{f.description}</p>
                    <span className="mt-6 inline-flex items-center gap-1.5 text-[14px] text-gold">
                      시작하기 <Icon name="arrow" size={16} className="transition-transform group-hover:translate-x-1" />
                    </span>
                  </Link>
                )
              })}
      </div>
    </section>
  )
}

/** 이번 계절 · 한정 4종 */
function SeasonSection() {
  const version = useModeStore((s) => s.version)
  const q = useQuery({ queryKey: ['products', version, 'season-home'], queryFn: () => fetchProducts(emptySearch('limit')) })
  if (q.isSuccess && q.data.items.length === 0) return null
  return (
    <section className="mx-auto max-w-[1280px] px-4 pt-12 pad:px-8 pad:pt-16">
      <div className="flex items-end justify-between">
        <div>
          <p className="text-[12px] tracking-[0.3em] text-gold">SEASONAL · LIMITED</p>
          <h2 className="mt-2 font-serif text-[24px] text-ink pad:text-[30px]">이번 계절 · 한정</h2>
        </div>
        <Link to={tabHref('limit')} className="inline-flex h-11 items-center gap-1 text-[14px] text-ink-sub hover:text-gold">
          전체 보기 <Icon name="next" size={16} />
        </Link>
      </div>
      <div className="mt-7 grid grid-cols-2 gap-x-4 gap-y-9 pad:grid-cols-4 pad:gap-x-7">
        {q.isPending
          ? Array.from({ length: 4 }, (_, i) => <SakeCardSkeleton key={i} />)
          : q.isError
            ? <div className="col-span-full"><ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} /></div>
            : q.data.items.slice(0, 4).map((s) => <SakeCard key={s.id} sake={s} />)}
      </div>
    </section>
  )
}
