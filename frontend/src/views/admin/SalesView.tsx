import { useState } from 'react'
import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { fetchSales } from '@/api/sales'
import { errorMessage } from '@/api/client'
import { PageHeader } from '@/components/layout/AdminShell'
import { Card, CardTitle } from '@/components/ui/Card'
import { Segmented } from '@/components/ui/Form'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States'
import { Delta, HatchBar, StatCard } from '@/components/dashboard/Charts'
import type { Range } from '@/types'
import { cn } from '@/utils/cn'
import { won, wonShort } from '@/utils/format'
import { RANGE_OPTIONS } from './DashboardView'

type Sort = 'qty' | 'sales'

/**
 * 판매 현황 (A-005): 기간 전환, 요약 4개, 상품별 판매 순위표(판매량순 ↔ 매출순, 상위 3개 진갈색), 종류별 매출 비중.
 * 집계는 재고 이동 중 사유가 "판매"인 기록만 (서버 SalesService).
 */
export function SalesView() {
  const [range, setRange] = useState<Range>('week')
  const [sort, setSort] = useState<Sort>('qty')
  const q = useQuery({ queryKey: ['admin', 'sales', range, sort], queryFn: () => fetchSales(range, sort) })
  const d = q.data
  const maxQty = d ? Math.max(1, ...d.rows.map((r) => r.qty)) : 1
  const maxRev = d ? Math.max(1, ...d.rows.map((r) => r.revenue)) : 1

  return (
    <>
      <PageHeader title="판매 현황" desc={d ? `${d.periodLabel} · ${d.compareLabel}` : ' '}
        actions={<Segmented value={range} options={RANGE_OPTIONS} onChange={setRange} />} />

      {q.isError ? (
        <Card><ErrorState tone="light" message={errorMessage(q.error)} onRetry={() => q.refetch()} /></Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            {!d ? Array.from({ length: 4 }, (_, i) => <Skeleton key={i} tone="light" className="h-[118px] rounded-card" />) : (
              <>
                <StatCard strong label="매출" value={wonShort(d.revenue)} sub={<Delta now={d.revenue} prev={d.revenuePrev} label={d.compareLabel} />} />
                <StatCard label="판매량" value={`${d.qty.toLocaleString('ko-KR')}병`}
                  sub={<Delta now={d.qty} prev={d.qtyPrev} label={d.compareLabel} fmt={(n) => n + '병'} />} />
                <StatCard label="평균 판매가" value={won(d.avgPrice)} sub="매출 ÷ 판매량" />
                <StatCard label="가장 많이 팔린 사케" value={d.topName ?? '-'} sub="판매량 기준" />
              </>
            )}
          </div>

          <div className="mt-4 grid gap-4 xl:grid-cols-[1.7fr_1fr]">
            <Card className="p-5">
              <CardTitle action={<Segmented value={sort} onChange={setSort}
                options={[{ key: 'qty', label: '판매량순' }, { key: 'sales', label: '매출순' }]} />}>
                상품별 판매 순위
              </CardTitle>
              {!d ? <Skeleton tone="light" className="mt-4 h-72" />
                : d.rows.length === 0 ? <EmptyState tone="light" title="이 기간에 판매 기록이 없습니다" />
                  : (
                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full min-w-[640px] text-[14px]">
                        <thead>
                          <tr className="border-b border-admin-line text-left text-[12px] text-admin-sub">
                            <th className="w-10 py-2 font-medium">순위</th>
                            <th className="py-2 font-medium">상품</th>
                            <th className="w-[28%] py-2 font-medium">{sort === 'qty' ? '판매량' : '매출'}</th>
                            <th className="w-16 py-2 text-right font-medium">병</th>
                            <th className="w-28 py-2 text-right font-medium">매출</th>
                            <th className="w-20 py-2 text-right font-medium">매출 비중</th>
                          </tr>
                        </thead>
                        <tbody>
                          {d.rows.map((r, i) => (
                            <tr key={r.id} className="border-b border-admin-line/60 last:border-0">
                              <td className="py-3">
                                <span className={cn('inline-flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-bold',
                                  i < 3 ? 'bg-primary text-white' : 'bg-cream text-admin-sub')}>{i + 1}</span>
                              </td>
                              <td className="py-3 pr-3">
                                <Link to={`/admin/products/${r.id}`} className="font-medium hover:text-gold-deep">{r.name}</Link>
                                <span className="ml-2 text-[12px] text-admin-sub">{r.type}</span>
                              </td>
                              <td className="py-3 pr-4">
                                <HatchBar tone={i < 3 ? 'dark' : 'gold'} ratio={sort === 'qty' ? r.qty / maxQty : r.revenue / maxRev} />
                              </td>
                              <td className="py-3 text-right font-bold">{r.qty}</td>
                              <td className="py-3 text-right">{won(r.revenue)}</td>
                              <td className="py-3 text-right text-admin-sub">{r.share}%</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
            </Card>

            <Card className="self-start p-5">
              <CardTitle>종류별 매출 비중</CardTitle>
              {!d ? <Skeleton tone="light" className="mt-4 h-60" />
                : d.types.length === 0 ? <EmptyState tone="light" title="판매 기록이 없습니다" />
                  : (
                    <ul className="mt-4 space-y-4">
                      {d.types.map((t, i) => (
                        <li key={t.type}>
                          <div className="mb-1.5 flex justify-between text-[14px]">
                            <span>{t.type}</span>
                            <span className="text-admin-sub"><b className="text-primary">{t.share}%</b> · {wonShort(t.revenue)}</span>
                          </div>
                          <HatchBar ratio={t.share / 100} tone={i === 0 ? 'dark' : i === 1 ? 'bronze' : 'gold'} />
                        </li>
                      ))}
                    </ul>
                  )}
            </Card>
          </div>
        </>
      )}
    </>
  )
}
