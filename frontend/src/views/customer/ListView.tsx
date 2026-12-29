import { useMemo } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { fetchProducts } from '@/api/products'
import { useModeStore } from '@/stores/modeStore'
import { useBoot, useShell } from '@/components/layout/CustomerShell'
import { Chip } from '@/components/ui/Chip'
import { Icon } from '@/components/ui/Icon'
import { SakeCard, SakeCardSkeleton } from '@/components/ui/SakeCard'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { cn } from '@/utils/cn'
import { errorMessage } from '@/api/client'
import {
  clearConditions, conditionChips, FACET_KEYS, hasConditions, parseSearch, TABS, toSearchParams, type FacetKey, type SearchState,
} from '@/utils/search'

/**
 * 목록 · 분류 탭 (C-002). 홈 아래쪽 #all 영역.
 * 탭에 맞는 칩 한 줄(하나만 선택, 골드 바탕). 조건 검색을 적용하면 제목이 "조건 검색 결과"가 되고 조건 칩 [향 4단계 ×]로 하나씩 해제.
 */
export function ListSection() {
  const location = useLocation()
  const navigate = useNavigate()
  const shell = useShell()
  const boot = useBoot()
  const version = useModeStore((s) => s.version)
  const state = useMemo(() => parseSearch(new URLSearchParams(location.search)), [location.search])
  const conditions = hasConditions(state)

  const query = useQuery({
    queryKey: ['products', version, toSearchParams(state).toString()],
    queryFn: ({ signal }) => fetchProducts(state, signal),
    placeholderData: keepPreviousData,
  })

  const go = (s: SearchState) => {
    const p = toSearchParams(s).toString()
    navigate({ pathname: '/', search: p ? '?' + p : '', hash: '#all' }, { replace: true, state: { scroll: false }, preventScrollReset: true })
  }

  const labelOf = (k: FacetKey, v: string) => {
    if (k === 'price') return boot.data?.priceBands.find((b) => b.key === v)?.label ?? v
    return query.data?.facets[k].find((f) => f.key === v)?.label ?? v
  }
  const chips = conditionChips(state, labelOf)
  const tabLabel = TABS.find((t) => t.key === state.tab)?.label ?? '전체 사케'
  const data = query.data

  return (
    <section id="all" className="scroll-mt-32 pad:scroll-mt-24">
      <div className="mx-auto max-w-[1280px] px-4 pb-16 pt-12 pad:px-8">
        <div className="flex items-end justify-between gap-4">
          <h2 className="font-serif text-[24px] text-ink pad:text-[30px]">
            {conditions ? '조건 검색 결과' : tabLabel}
            <span className="ml-3 align-middle font-sans text-[15px] text-gold">{data ? `${data.total}종` : ''}</span>
          </h2>
          <button type="button" onClick={(e) => shell.openSearch(e.currentTarget)}
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full border border-gold/70 px-4 text-[14px] text-gold hover:bg-hover">
            <Icon name="sliders" size={17} /> 조건 검색
          </button>
        </div>

        {conditions ? (
          <div className="mt-5 flex flex-wrap items-center gap-2">
            {chips.map((c) => (
              <button key={c.id} type="button" onClick={() => go(c.remove(state))}
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-gold bg-gold/10 pl-4 pr-3 text-[14px] text-gold hover:bg-gold/20"
                aria-label={`${c.label} 조건 해제`}>
                {c.label} <Icon name="close" size={14} />
              </button>
            ))}
            <span className="mx-1 h-4 w-px bg-line-strong" />
            <button type="button" onClick={(e) => shell.openSearch(e.currentTarget)} className="h-10 px-2 text-[14px] text-ink-sub hover:text-gold">조건 바꾸기</button>
            <button type="button" onClick={() => go(clearConditions(state))} className="h-10 px-2 text-[14px] text-ink-sub hover:text-gold">모두 지우기</button>
          </div>
        ) : (
          data && data.tabChips.length > 0 && (
            <div className="no-scrollbar -mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pad:mx-0 pad:flex-wrap pad:px-0">
              <Chip selected={!state.f} onClick={() => go({ ...state, f: '' })}>전체</Chip>
              {data.tabChips.map((c) => (
                <Chip key={c.key} selected={state.f === c.key} count={c.count} onClick={() => go({ ...state, f: state.f === c.key ? '' : c.key })}>
                  {c.label}
                </Chip>
              ))}
            </div>
          )
        )}

        <div className={cn('mt-8 transition-opacity', query.isFetching && query.isPlaceholderData && 'opacity-60')}>
          {query.isPending ? (
            <Grid>{Array.from({ length: 8 }, (_, i) => <SakeCardSkeleton key={i} />)}</Grid>
          ) : query.isError ? (
            <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
          ) : data!.items.length === 0 ? (
            <EmptyState
              title={conditions ? '조건에 맞는 사케가 없어요' : '아직 안내할 사케가 없어요'}
              desc={conditions ? '조건을 조금 줄여 다시 찾아보세요.' : undefined}
              action={conditions && (
                <button type="button" onClick={() => go(clearConditions(state))}
                  className="inline-flex h-11 items-center rounded-full border border-gold px-5 text-[14px] text-gold">모두 지우기</button>
              )}
            />
          ) : (
            <Grid>{data!.items.map((s) => <SakeCard key={s.id} sake={s} />)}</Grid>
          )}
        </div>
      </div>
    </section>
  )
}

function Grid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-x-4 gap-y-9 pad:grid-cols-4 pad:gap-x-7 pad:gap-y-12">{children}</div>
}

export { FACET_KEYS }
