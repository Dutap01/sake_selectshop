import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { fetchProducts } from '@/api/products'
import { useModeStore } from '@/stores/modeStore'
import { TASTE_AXES, type Facet } from '@/types'
import { Chip } from '@/components/ui/Chip'
import { Icon } from '@/components/ui/Icon'
import { TasteSlider } from '@/components/ui/TasteSlider'
import { cn } from '@/utils/cn'
import { emptySearch, FACET_KEYS, FACET_LABELS, parseSearch, toggle, toSearchParams, type SearchState } from '@/utils/search'
import { useIsMobile } from '@/utils/useMedia'
import { useDebounced } from '@/utils/useDebounced'

/**
 * 조건 검색 패널 (C-003, 7장).
 * 페이지를 이동하지 않고 버튼 바로 아래에 열린다 (iPad 폭 600px, 최대 높이 720px, 내부 스크롤, 1열: 이름 → 맛 → 분류).
 * 뒤 화면은 살짝 어둡게, 바깥 클릭 · × · 버튼 재클릭으로 닫힌다. 모바일은 전체 폭.
 * 맛: 선 위 점 5개(1~5단계), 같은 점 다시 누르면 해제, 선택 단계 ±1 범위. 분류: 같은 분류 OR, 분류끼리 AND.
 * 결과 0개가 되는 칩은 숨기고 0개가 되는 맛 단계는 잠근다 (서버 패싯 계산).
 */
export function SearchPanel({ anchor, onClose }: { anchor: HTMLElement; onClose: () => void }) {
  const location = useLocation()
  const navigate = useNavigate()
  const mobile = useIsMobile()
  const version = useModeStore((s) => s.version)
  const [draft, setDraft] = useState<SearchState>(() => {
    const cur = parseSearch(new URLSearchParams(location.pathname === '/' ? location.search : ''))
    return { ...cur, tab: 'all', f: '' }
  })
  const [pos, setPos] = useState<{ top: number; right: number; maxH: number }>({ top: 80, right: 16, maxH: 600 })

  useLayoutEffect(() => {
    const place = () => {
      const r = anchor.getBoundingClientRect()
      const top = Math.round(r.bottom + 10)
      setPos({ top, right: Math.max(16, Math.round(window.innerWidth - r.right)), maxH: Math.min(720, window.innerHeight - top - 16) })
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [anchor])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose])

  const debounced = useDebounced(draft, 220)
  const query = useQuery({
    queryKey: ['products', version, toSearchParams(debounced).toString(), 'panel'],
    queryFn: ({ signal }) => fetchProducts(debounced, signal),
    placeholderData: keepPreviousData,
  })
  const facets = query.data?.facets
  const total = query.data?.total

  const apply = () => {
    const p = toSearchParams({ ...draft, tab: 'all', f: '' })
    navigate({ pathname: '/', search: p.toString() ? '?' + p.toString() : '', hash: '#all' })
    onClose()
  }

  const resetTaste = () => setDraft((d) => ({ ...d, taste: {} }))
  const resetAll = () => setDraft(emptySearch())

  const facetList = useMemo(() => {
    if (!facets) return []
    return FACET_KEYS.map((k) => ({ key: k, items: facets[k] as Facet[] })).filter((g) => g.items.length > 0)
  }, [facets])

  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/45 animate-fade-in" onMouseDown={onClose} aria-hidden />
      <div
        role="dialog"
        aria-label="조건 검색"
        className={cn('bg-panel fixed z-[55] flex flex-col overflow-hidden border border-gold/70 shadow-pop animate-rise',
          mobile ? 'inset-x-0 rounded-b-3xl border-x-0' : 'w-[600px] rounded-3xl')}
        style={mobile ? { top: pos.top - 4, maxHeight: `calc(100dvh - ${pos.top}px)` } : { top: pos.top, right: pos.right, maxHeight: pos.maxH }}
      >
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <h2 className="font-serif text-[19px] text-ink">조건 검색</h2>
          <button type="button" onClick={onClose} aria-label="닫기" className="-mr-2 flex h-11 w-11 items-center justify-center text-ink-sub hover:text-gold">
            <Icon name="close" size={22} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {/* 이름 */}
          <section>
            <h3 className="mb-2.5 text-[13px] tracking-wide text-gold">이름으로 찾기</h3>
            <div className="relative">
              <Icon name="search" size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-sub" />
              <input
                value={draft.q}
                onChange={(e) => setDraft((d) => ({ ...d, q: e.target.value }))}
                placeholder="한글명 · 일본어명 · 양조장"
                className="h-12 w-full rounded-full border border-line-strong bg-bg/50 pl-11 pr-4 text-[15px] text-ink outline-none placeholder:text-ink-sub/70 focus:border-gold"
              />
            </div>
          </section>

          {/* 맛 */}
          <section className="mt-7">
            <div className="mb-1 flex items-center justify-between">
              <h3 className="text-[13px] tracking-wide text-gold">맛</h3>
              <button type="button" onClick={resetTaste} disabled={Object.keys(draft.taste).length === 0}
                className="inline-flex h-9 items-center gap-1 text-[13px] text-ink-sub hover:text-gold disabled:opacity-40">
                <Icon name="refresh" size={14} /> 맛 초기화
              </button>
            </div>
            <div className="flex justify-between pl-[72px] pr-[80px] text-[11px] text-ink-sub/80"><span>약하게</span><span>강하게</span></div>
            <div className="space-y-0.5">
              {TASTE_AXES.map((axis, i) => (
                <TasteSlider
                  key={axis}
                  label={axis}
                  value={draft.taste[i + 1] ?? null}
                  locked={facets?.taste[i]?.map((c) => c === 0)}
                  onChange={(v) =>
                    setDraft((d) => {
                      const t = { ...d.taste }
                      if (v === null) delete t[i + 1]
                      else t[i + 1] = v
                      return { ...d, taste: t }
                    })
                  }
                />
              ))}
            </div>
          </section>

          {/* 분류 */}
          {facetList.map((g) => (
            <section key={g.key} className="mt-7">
              <h3 className="mb-3 text-[13px] tracking-wide text-gold">{FACET_LABELS[g.key]}</h3>
              <div className="flex flex-wrap gap-2">
                {g.items.map((f) => (
                  <Chip key={f.key} size="sm" selected={draft[g.key].includes(f.key)} count={f.count}
                    onClick={() => setDraft((d) => ({ ...d, [g.key]: toggle(d[g.key], f.key) }))}>
                    {f.label}
                  </Chip>
                ))}
              </div>
            </section>
          ))}
          {query.isError && <p className="mt-6 text-sm text-ink-sub">개수를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p>}
        </div>

        <div className="flex items-center gap-3 border-t border-line px-6 py-4">
          <button type="button" onClick={resetAll} className="inline-flex h-12 items-center gap-1.5 px-2 text-[15px] text-ink-sub hover:text-gold">
            <Icon name="refresh" size={16} /> 전체 초기화
          </button>
          <button type="button" onClick={apply} disabled={total === 0}
            className="ml-auto inline-flex h-12 min-w-48 items-center justify-center rounded-full bg-gold px-6 text-[16px] font-medium text-bg transition-opacity disabled:opacity-40">
            {total === undefined ? '사케 보기' : `${total}개 사케 보기`}
          </button>
        </div>
      </div>
    </>
  )
}
