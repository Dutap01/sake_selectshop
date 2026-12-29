import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { fetchDashboard } from '@/api/sales'
import { errorMessage } from '@/api/client'
import { PageHeader } from '@/components/layout/AdminShell'
import { SpecLink } from '@/components/layout/SpecLink'
import { Card, CardTitle } from '@/components/ui/Card'
import { Segmented } from '@/components/ui/Form'
import { Icon } from '@/components/ui/Icon'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States'
import { Delta, StatCard, TrendChart } from '@/components/dashboard/Charts'
import type { Range } from '@/types'
import { cn } from '@/utils/cn'
import { won, wonShort } from '@/utils/format'

export const RANGE_OPTIONS: { key: Range; label: string }[] = [
  { key: 'day', label: '일간' },
  { key: 'week', label: '주간' },
  { key: 'month', label: '월간' },
]

const TREND_LABEL: Record<Range, string> = { day: '시간대별 매출', week: '요일별 매출', month: '주별 매출' }

/**
 * 대시보드 (A-002). 수익이 아닌 "매출"로 표기한다.
 * 숫자 4개 → 3칸(매출 추이 · 재고 적은 순 · TOP 5) → 확인할 일 칩.
 */
export function DashboardView() {
  const [range, setRange] = useState<Range>('day')
  const navigate = useNavigate()
  const q = useQuery({ queryKey: ['admin', 'dashboard', range], queryFn: () => fetchDashboard(range) })
  const d = q.data

  return (
    <>
      <PageHeader
        title="대시보드"
        desc={d ? `${d.periodLabel} · ${d.compareLabel}` : ' '}
        actions={
          <>
            <SpecLink tone="light" />
            <Segmented value={range} options={RANGE_OPTIONS} onChange={setRange} />
          </>
        }
      />

      {q.isError ? (
        <Card><ErrorState tone="light" message={errorMessage(q.error)} onRetry={() => q.refetch()} /></Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            {!d ? (
              Array.from({ length: 4 }, (_, i) => <Skeleton key={i} tone="light" className="h-[118px] rounded-card" />)
            ) : (
              <>
                <StatCard strong label="매출" value={wonShort(d.revenue)} sub={<Delta now={d.revenue} prev={d.revenuePrev} label={d.compareLabel} />} />
                <StatCard label="판매량" value={`${d.qty.toLocaleString('ko-KR')}병`}
                  sub={<Delta now={d.qty} prev={d.qtyPrev} label={d.compareLabel} fmt={(n) => n + '병'} />} />
                <StatCard label={`재고 부족 (${d.lowStockThreshold}병 이하)`} value={`${d.lowStockCount}종`} warn={d.lowStockCount > 0}
                  sub="누르면 상품 관리에서 봅니다" onClick={() => navigate('/admin/products?filter=low')} />
                <StatCard label="SOLD OUT" value={`${d.soldOutCount}종`} warn={d.soldOutCount > 0}
                  sub="자동 SOLD OUT 포함" onClick={() => navigate('/admin/products?filter=soldout')} />
              </>
            )}
          </div>

          <div className="mt-4 grid gap-4 xl:grid-cols-[1.5fr_1fr_1fr]">
            <Card className="p-5">
              <CardTitle>{TREND_LABEL[range]}</CardTitle>
              {!d ? <Skeleton tone="light" className="mt-4 h-[230px]" />
                : d.trend.every((b) => b.revenue === 0)
                  ? <EmptyState tone="light" title="이 기간에 판매 기록이 없습니다" className="h-[250px]" />
                  : <TrendChart data={d.trend} />}
            </Card>

            <Card className="p-5">
              <CardTitle action={<Link to="/admin/products?filter=low" className="text-[13px] text-gold-deep hover:underline">상품 관리 ›</Link>}>
                재고 적은 순
              </CardTitle>
              {!d ? <Skeleton tone="light" className="mt-4 h-[230px]" />
                : d.lowStock.length === 0 ? <EmptyState tone="light" title="판매중인 상품이 없습니다" />
                  : (
                    <ul className="mt-3 divide-y divide-admin-line">
                      {d.lowStock.map((s) => (
                        <li key={s.id}>
                          <Link to={`/admin/products/${s.id}`} className="flex h-12 items-center justify-between gap-3 hover:text-gold-deep">
                            <span className="truncate text-[14px]">{s.name}</span>
                            <span className={cn('shrink-0 text-[15px] font-bold',
                              s.stock <= 0 ? 'text-warn' : s.stock <= d.lowStockThreshold ? 'text-gold-deep' : 'text-primary')}>
                              {s.stock}병
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
            </Card>

            <Card className="p-5">
              <CardTitle action={<Link to="/admin/sales" className="text-[13px] text-gold-deep hover:underline">판매 현황 ›</Link>}>
                많이 팔린 사케 TOP 5
              </CardTitle>
              {!d ? <Skeleton tone="light" className="mt-4 h-[230px]" />
                : d.top.length === 0 ? <EmptyState tone="light" title="이 기간에 판매 기록이 없습니다" />
                  : (
                    <ol className="mt-3 divide-y divide-admin-line">
                      {d.top.map((t, i) => (
                        <li key={t.id} className="flex h-12 items-center gap-3">
                          <span className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-bold',
                            i < 3 ? 'bg-primary text-white' : 'bg-cream text-admin-sub')}>{i + 1}</span>
                          <span className="min-w-0 flex-1 truncate text-[14px]">{t.name}</span>
                          <span className="shrink-0 text-right text-[12px] leading-tight text-admin-sub">
                            <b className="text-[14px] text-primary">{t.qty}병</b><br />{won(t.revenue)}
                          </span>
                        </li>
                      ))}
                    </ol>
                  )}
            </Card>
          </div>

          <Card className="mt-4 flex flex-wrap items-center gap-3 p-5">
            <span className="mr-2 text-[15px] font-bold">확인할 일</span>
            {!d ? <Skeleton tone="light" className="h-9 w-80" /> : (
              <>
                <TodoChip to="/admin/products?filter=low" label={`재고 ${d.lowStockThreshold}병 이하`} count={d.lowStockCount} />
                <TodoChip to="/admin/products?filter=soldout" label="SOLD OUT" count={d.soldOutCount} />
                <TodoChip to="/admin/tags" label="맛점수 없는 상품" count={d.missingTasteCount} />
              </>
            )}
          </Card>
        </>
      )}
    </>
  )
}

function TodoChip({ to, label, count }: { to: string; label: string; count: number }) {
  return (
    <Link to={to} className={cn('inline-flex h-11 items-center gap-2 rounded-full border px-4 text-[14px] transition-colors',
      count > 0 ? 'border-warn/40 bg-warn-bg text-warn hover:border-warn' : 'border-admin-line bg-white text-admin-sub hover:text-primary')}>
      {label} <b>{count}</b> <Icon name="next" size={15} />
    </Link>
  )
}
