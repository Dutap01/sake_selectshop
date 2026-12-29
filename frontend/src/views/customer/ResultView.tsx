import { Link, useLocation, useSearchParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { postRecommend } from '@/api/recommend'
import { errorMessage } from '@/api/client'
import { useModeStore } from '@/stores/modeStore'
import { CustomerShell } from '@/components/layout/CustomerShell'
import { PhotoBox } from '@/components/ui/Bottle'
import { Icon } from '@/components/ui/Icon'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States'
import type { RecommendItem } from '@/types'
import { cn } from '@/utils/cn'
import { priceText } from '@/utils/price'
import { useIsMobile } from '@/utils/useMedia'
import { decodeAnswers } from './QuizView'

/**
 * 추천 결과 (C-008): 결과 요약(고른 스타일 한 줄) → 1위 큰 카드 → 2~5위.
 * 모든 카드에 2줄 이내 설명(한 줄 문구) + 이유 칩. 상세에서 "‹ 추천 결과로"로 같은 결과에 돌아온다 (응답을 URL 에 유지).
 */
export function ResultView() {
  const [params] = useSearchParams()
  const location = useLocation()
  const mobile = useIsMobile()
  const version = useModeStore((s) => s.version)
  const flow = params.get('flow') ?? ''
  const a = params.get('a') ?? ''
  const answers = Object.fromEntries(decodeAnswers(a))
  const q = useQuery({ queryKey: ['recommend', version, flow, a], queryFn: () => postRecommend(flow, answers), staleTime: Infinity })

  const r = encodeURIComponent(location.search.replace(/^\?/, ''))
  const link = (item: RecommendItem) =>
    `/sake/${encodeURIComponent(item.card.slug)}?r=${r}` + (q.data?.logId ? `&rl=${q.data.logId}` : '')

  return (
    <CustomerShell variant="simple">
      <div className="mx-auto max-w-[1280px] px-4 pb-16 pt-8 pad:px-8 pad:pt-12">
        {q.isPending ? (
          <>
            <Skeleton className="h-5 w-40" />
            <Skeleton className="mt-4 h-10 w-2/3" />
            <Skeleton className="mt-10 h-80" />
          </>
        ) : q.isError ? (
          <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} className="min-h-[50vh]" />
        ) : (
          <>
            <p className="text-[13px] tracking-wide text-gold">{q.data.title}</p>
            <h1 className="mt-3 font-serif text-[26px] leading-snug text-ink pad:text-[34px]">{q.data.summary}</h1>
            {q.data.relaxed && (
              <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-gold/12 px-4 py-2 text-[14px] text-gold">
                <Icon name="info" size={16} /> 조건을 조금 넓혀 찾았어요
              </p>
            )}

            {q.data.items.length === 0 ? (
              <EmptyState title="지금은 조건에 맞는 사케가 없어요" desc="다른 조건으로 다시 찾아보거나 직원에게 문의해 주세요." />
            ) : (
              <>
                <TopCard item={q.data.items[0]} to={link(q.data.items[0])} />
                {q.data.items.length > 1 && (
                  <ol className="mt-10 grid gap-4 pad:grid-cols-2 pad:gap-x-8 pad:gap-y-6">
                    {q.data.items.slice(1).map((item, i) => (
                      <li key={item.card.id}>
                        <Link to={link(item)} className="group flex gap-5 rounded-2xl border border-line p-4 transition-colors hover:border-gold/60 hover:bg-hover/60">
                          <PhotoBox src={item.card.photo} alt={item.card.name} className="w-24 shrink-0 pad:w-28" />
                          <div className="min-w-0 flex-1 py-1">
                            <p className="text-[12px] text-gold">{i + 2}위 · {item.card.type}</p>
                            <h3 className="mt-1 font-serif text-[18px] leading-snug text-ink">{item.card.name}</h3>
                            <p className="mt-1 text-[15px] text-gold">{priceText(item.card.price)}</p>
                            {item.card.tagline && <p className="mt-2 line-clamp-2 text-[14px] leading-relaxed text-ink-sub">{item.card.tagline}</p>}
                            <Reasons reasons={item.reasons} className="mt-3" />
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ol>
                )}
              </>
            )}

            <p className="mt-12 border-t border-line pt-6 text-[13px] leading-relaxed text-ink-sub">
              추천 결과는 선택하신 응답과 상품 정보로 계산한 참고용 안내입니다. 맛은 개인차가 있으니 궁금한 점은 직원에게 편하게 물어봐 주세요.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to={`/find/${flow}`} className="inline-flex h-12 items-center gap-2 rounded-full border border-gold px-6 text-[15px] text-gold hover:bg-hover">
                <Icon name="refresh" size={17} /> 다시 하기
              </Link>
              <Link to="/#all" className="inline-flex h-12 items-center gap-2 rounded-full border border-line-strong px-6 text-[15px] text-ink hover:border-gold">
                전체 보기 <Icon name="arrow" size={17} />
              </Link>
              {mobile && (
                <Link to="/find" className="inline-flex h-12 items-center px-3 text-[15px] text-ink-sub">다른 방법으로 찾기</Link>
              )}
            </div>
          </>
        )}
      </div>
    </CustomerShell>
  )
}

function TopCard({ item, to }: { item: RecommendItem; to: string }) {
  return (
    <Link to={to} className="group mt-8 grid overflow-hidden rounded-3xl border border-gold/70 transition-colors hover:bg-hover/50 pad:grid-cols-[360px_1fr]">
      <PhotoBox src={item.card.photo} alt={item.card.name} />
      <div className="flex flex-col justify-center p-6 pad:p-10">
        <p className="font-serif text-[15px] text-gold">1위 추천</p>
        <p className="mt-3 text-[13px] text-ink-sub">{[item.card.type, item.card.region, item.card.brewery].filter(Boolean).join(' · ')}</p>
        <h2 className="mt-2 font-serif text-[28px] leading-tight text-ink pad:text-[36px]">{item.card.name}</h2>
        {item.card.nameJa && <p className="mt-1 font-serif text-[16px] text-ink-sub">{item.card.nameJa}</p>}
        <p className="mt-5 font-serif text-[26px] text-gold">
          {priceText(item.card.price)}
          {item.card.price !== null && item.card.volumeMl && <span className="ml-2 font-sans text-[14px] text-ink-sub">{item.card.volumeMl}ml</span>}
        </p>
        {item.card.tagline && <p className="mt-4 line-clamp-2 text-[16px] leading-relaxed text-ink/90">{item.card.tagline}</p>}
        <Reasons reasons={item.reasons} className="mt-6" />
        <span className="mt-7 inline-flex items-center gap-1.5 text-[15px] text-gold">
          자세히 보기 <Icon name="arrow" size={17} className="transition-transform group-hover:translate-x-1" />
        </span>
      </div>
    </Link>
  )
}

/** 이유 칩 "맛 ✓ 예산 ✓ 페어링 ✓" */
function Reasons({ reasons, className }: { reasons: string[]; className?: string }) {
  if (reasons.length === 0) return null
  return (
    <div className={cn('flex flex-wrap gap-2', className)}>
      {reasons.map((r) => (
        <span key={r} className="inline-flex h-8 items-center gap-1 rounded-full border border-gold/60 px-3 text-[13px] text-gold">
          {r} <Icon name="check" size={14} strokeWidth={2} />
        </span>
      ))}
    </div>
  )
}
