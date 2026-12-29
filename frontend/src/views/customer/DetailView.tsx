import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { fetchDetail } from '@/api/products'
import { postRecoClick } from '@/api/recommend'
import { errorMessage } from '@/api/client'
import { useModeStore } from '@/stores/modeStore'
import { CustomerShell, tabHref, useBoot } from '@/components/layout/CustomerShell'
import { PhotoBox } from '@/components/ui/Bottle'
import { GoldTag } from '@/components/ui/Chip'
import { Icon } from '@/components/ui/Icon'
import { SakeCard } from '@/components/ui/SakeCard'
import { SoldOutBadge } from '@/components/ui/SoldOutBadge'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States'
import { TasteBars, TasteRadar } from '@/components/ui/TasteRadar'
import type { Sake, SakeDetail } from '@/types'
import { cn } from '@/utils/cn'
import { score } from '@/utils/format'
import { priceText } from '@/utils/price'

/**
 * 상품 상세 (C-004) · 비노출 안내 (C-009).
 * 추천 결과에서 들어오면 ?r=(결과 주소) 로 "‹ 추천 결과로" 복귀.
 */
export function DetailView() {
  const { slug = '' } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const version = useModeStore((s) => s.version)
  const resultQuery = params.get('r')
  const logId = Number(params.get('rl')) || null
  const q = useQuery({ queryKey: ['detail', version, slug], queryFn: () => fetchDetail(slug) })

  const logged = useRef(false)
  useEffect(() => {
    if (logId && q.data?.id && !logged.current) {
      logged.current = true
      postRecoClick(logId, q.data.id).catch(() => {})
    }
  }, [logId, q.data?.id])

  useEffect(() => window.scrollTo({ top: 0 }), [slug])

  const back = resultQuery ? () => navigate('/result?' + resultQuery) : undefined
  const linkFor = (s: Sake) => `/sake/${encodeURIComponent(s.slug)}` + (resultQuery ? `?r=${encodeURIComponent(resultQuery)}` : '')

  return (
    <CustomerShell variant="detail" backLabel={resultQuery ? '추천 결과로' : '뒤로'} onBack={back}>
      {q.isPending ? (
        <DetailSkeleton />
      ) : q.isError ? (
        <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} className="min-h-[60vh]" />
      ) : q.data.state === 'HIDDEN' ? (
        <HiddenNotice />
      ) : (
        <Detail d={q.data} linkFor={linkFor} />
      )}
    </CustomerShell>
  )
}

function HiddenNotice() {
  return (
    <EmptyState
      className="min-h-[60vh]"
      title="현재 안내하지 않는 상품입니다"
      desc="다른 사케를 둘러보시거나 직원에게 문의해 주세요."
      action={<Link to="/" className="inline-flex h-12 items-center rounded-full border border-gold px-6 text-[15px] text-gold">처음으로</Link>}
    />
  )
}

function Detail({ d, linkFor }: { d: SakeDetail; linkFor: (s: Sake) => string }) {
  const boot = useBoot()
  const [photo, setPhoto] = useState(0)
  const [chart, setChart] = useState<'radar' | 'bars'>('radar')
  const soldOut = d.state === 'SOLD_OUT'
  const seasonEnd = d.state === 'SEASON_END'
  const mainPhoto = d.photos[photo] ?? null

  const similar = d.similar.length > 0 && (
    <section className="mx-auto max-w-[1280px] px-4 pb-16 pt-12 pad:px-8">
      <h2 className="font-serif text-[22px] text-ink pad:text-[26px]">{soldOut || seasonEnd ? '대신 이런 사케는 어떠세요' : '비슷한 사케'}</h2>
      <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-9 pad:grid-cols-4 pad:gap-x-7">
        {d.similar.map((s) => <SakeCard key={s.id} sake={s} to={linkFor(s)} />)}
      </div>
    </section>
  )

  return (
    <article className="animate-fade-in">
      <div className="mx-auto max-w-[1280px] px-4 pt-5 pad:px-8 pad:pt-8">
        <nav className="flex flex-wrap items-center gap-1.5 text-[13px] text-ink-sub" aria-label="경로">
          <Link to={tabHref('all')} className="hover:text-gold">전체 사케</Link>
          {d.type && (<><Icon name="next" size={13} /><Link to={tabHref('type')} className="hover:text-gold">{d.type}</Link></>)}
          <Icon name="next" size={13} /><span className="text-ink">{d.name}</span>
        </nav>

        <div className="mt-6 grid gap-8 pad:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] pad:gap-14">
          {/* 사진 (최대 5장, 썸네일 선택 골드 외곽선) */}
          <div>
            <div className="relative">
              <PhotoBox src={mainPhoto} alt={d.name ?? ''} dim={soldOut || seasonEnd} />
              <SoldOutBadge text={seasonEnd ? '시즌 종료' : d.badge} className="absolute left-4 top-4" />
            </div>
            {d.photos.length > 1 && (
              <div className="mt-3 flex gap-2.5">
                {d.photos.map((p, i) => (
                  <button key={p} type="button" onClick={() => setPhoto(i)} aria-label={`사진 ${i + 1}`}
                    className={cn('w-16 overflow-hidden ring-offset-2 ring-offset-bg transition', i === photo ? 'ring-2 ring-gold' : 'opacity-70 hover:opacity-100')}>
                    <PhotoBox src={p} alt="" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="pad:pt-2">
            <p className="text-[13px] tracking-wide text-ink-sub">{[d.type, d.region, d.brewery].filter(Boolean).join(' · ')}</p>
            <h1 className="mt-3 font-serif text-[30px] leading-tight text-ink pad:text-[40px]">{d.name}</h1>
            {d.nameJa && <p className="mt-2 font-serif text-[17px] text-ink-sub">{d.nameJa}</p>}
            {d.tagline && <p className="mt-5 text-[17px] leading-relaxed text-ink">{d.tagline}</p>}

            {seasonEnd ? (
              <div className="mt-8 rounded-2xl border border-line-strong p-6">
                <p className="font-serif text-[20px] text-gold">{d.message}</p>
                <p className="mt-2 text-[14px] text-ink-sub">다음 시즌에 다시 만나요. 아래에서 비슷한 사케를 골라 보세요.</p>
              </div>
            ) : (
              <>
                <div className="mt-8 border-y border-line py-5">
                  <div className="flex items-baseline gap-3">
                    <span className={cn('font-serif text-[30px] text-gold', soldOut && 'text-ink-sub line-through decoration-1')}>{priceText(d.price)}</span>
                    {d.volumeMl && <span className="text-[15px] text-ink-sub">{d.volumeMl}ml</span>}
                  </div>
                  <p className="mt-1.5 text-[13px] text-ink-sub">{boot.data?.mode.label} 가격</p>
                </div>
                {d.message && (
                  <p className={cn('mt-5 rounded-2xl px-5 py-4 text-[15px]', soldOut ? 'border border-line-strong text-ink' : 'bg-gold/12 text-gold')}>
                    {d.state === 'RESTOCK_SOON' && d.restockDate ? `${d.restockDate.replace(/^\d{4}-0?(\d+)-0?(\d+)$/, '$1월 $2일')} 재입고 예정입니다.` : d.message}
                  </p>
                )}
                {d.foods.length > 0 && (
                  <div className="mt-7">
                    <h2 className="text-[13px] tracking-wide text-gold">어울리는 음식</h2>
                    <div className="mt-3 flex flex-wrap gap-2">{d.foods.map((f) => <GoldTag key={f}>{f}</GoldTag>)}</div>
                  </div>
                )}
                {d.serveTemps.length > 0 && (
                  <div className="mt-6">
                    <h2 className="text-[13px] tracking-wide text-gold">추천 온도</h2>
                    <div className="mt-3 flex gap-2">
                      {['차갑게', '상온', '따뜻하게'].map((t) => (
                        <span key={t} className={cn('inline-flex h-9 items-center rounded-full px-4 text-[14px]',
                          d.serveTemps.includes(t) ? 'bg-gold text-bg' : 'border border-line text-ink-sub/60')}>{t}</span>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {(soldOut || seasonEnd) && similar}

      {!seasonEnd && (
        <div className="mx-auto mt-14 grid max-w-[1280px] gap-12 px-4 pad:grid-cols-2 pad:px-8">
          {d.taste && (
            <section>
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-[22px] text-ink">맛 성향</h2>
                <div className="flex rounded-full border border-line-strong p-1">
                  {(['radar', 'bars'] as const).map((c) => (
                    <button key={c} type="button" onClick={() => setChart(c)} aria-pressed={chart === c}
                      className={cn('inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px]', chart === c ? 'bg-gold text-bg' : 'text-ink-sub')}>
                      <Icon name={c === 'radar' ? 'radar' : 'bars'} size={15} /> {c === 'radar' ? '레이더' : '막대'}
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-6 flex justify-center">
                {chart === 'radar' ? <TasteRadar taste={d.taste} size={300} /> : <div className="w-full"><TasteBars taste={d.taste} /></div>}
              </div>
            </section>
          )}
          <section>
            {d.tastingNote && (
              <>
                <h2 className="font-serif text-[22px] text-ink">테이스팅 노트</h2>
                <p className="mt-4 text-[16px] leading-[1.85] text-ink/90">{d.tastingNote}</p>
                {d.tastingKeywords.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-2">{d.tastingKeywords.map((k) => <GoldTag key={k}>{k}</GoldTag>)}</div>
                )}
              </>
            )}
            <h2 className="mt-10 font-serif text-[22px] text-ink">상품 정보</h2>
            <dl className="mt-4 divide-y divide-line border-y border-line text-[15px]">
              {d.info.map((r) => (
                <div key={r.label} className="flex py-3">
                  <dt className="w-28 shrink-0 text-ink-sub">{r.label}</dt>
                  <dd className="text-ink">{r.value}</dd>
                </div>
              ))}
              {d.smvDisplay === 'SHOW' && (d.smv !== null || d.acidity !== null) && <SmvRows d={d} />}
            </dl>
            {d.smvDisplay === 'COLLAPSE' && (d.smv !== null || d.acidity !== null) && (
              <details className="group mt-2">
                <summary className="flex h-11 cursor-pointer list-none items-center gap-1.5 text-[14px] text-ink-sub hover:text-gold">
                  <Icon name="info" size={16} /> 일본주도 · 산도
                  <Icon name="next" size={14} className="transition-transform group-open:rotate-90" />
                </summary>
                <dl className="divide-y divide-line border-y border-line text-[15px]"><SmvRows d={d} /></dl>
              </details>
            )}
          </section>
        </div>
      )}

      {!seasonEnd && d.story && (
        <section className="mx-auto mt-14 max-w-[1280px] px-4 pad:px-8">
          <div className="border-t border-line pt-12 pad:grid pad:grid-cols-[200px_1fr] pad:gap-10">
            <h2 className="font-serif text-[22px] text-ink">이야기</h2>
            <p className="mt-4 whitespace-pre-line text-[16px] leading-[1.9] text-ink/90 pad:mt-0">{d.story}</p>
          </div>
        </section>
      )}

      {!(soldOut || seasonEnd) && similar}
      {d.similar.length === 0 && <div className="h-16" />}
    </article>
  )
}

function SmvRows({ d }: { d: SakeDetail }) {
  return (
    <>
      {d.smv !== null && (
        <div className="flex py-3"><dt className="w-28 shrink-0 text-ink-sub">일본주도</dt><dd className="text-ink">{d.smv > 0 ? '+' : ''}{score(d.smv)}</dd></div>
      )}
      {d.acidity !== null && (
        <div className="flex py-3"><dt className="w-28 shrink-0 text-ink-sub">산도</dt><dd className="text-ink">{score(d.acidity)}</dd></div>
      )}
    </>
  )
}

function DetailSkeleton() {
  return (
    <div className="mx-auto grid max-w-[1280px] gap-10 px-4 pt-14 pad:grid-cols-[5fr_6fr] pad:px-8">
      <Skeleton className="aspect-[3/4]" />
      <div>
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="mt-4 h-10 w-3/4" />
        <Skeleton className="mt-3 h-5 w-1/2" />
        <Skeleton className="mt-10 h-14 w-full" />
      </div>
    </div>
  )
}
