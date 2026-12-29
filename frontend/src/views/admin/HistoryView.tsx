import { useState } from 'react'
import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { fetchHistory } from '@/api/admin'
import { errorMessage } from '@/api/client'
import { PageHeader } from '@/components/layout/AdminShell'
import { Card } from '@/components/ui/Card'
import { Button, Input, Segmented } from '@/components/ui/Form'
import { Icon } from '@/components/ui/Icon'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States'
import type { HistoryEntry } from '@/types'
import { cn } from '@/utils/cn'
import { dateTime } from '@/utils/format'
import { useDebounced } from '@/utils/useDebounced'

type Days = '1' | '7' | '30' | '90'

/** 변경 이력 (A-014): 시각 · 기기 · 상품 · 항목 · 변경 전 → 후. 자동 SOLD OUT 같은 시스템 변경 포함, 90일 보관, CSV */
export function HistoryView() {
  const [days, setDays] = useState<Days>('7')
  const [text, setText] = useState('')
  const q = useDebounced(text, 300)
  const list = useQuery({ queryKey: ['admin', 'history', days, q], queryFn: () => fetchHistory(Number(days), q) })

  return (
    <>
      <PageHeader title="변경 이력" desc="가격 · 재고 · 상태 등 모든 변경과 시스템 자동 변경(자동 SOLD OUT)을 90일 동안 보관합니다."
        actions={
          <>
            <Segmented value={days} onChange={setDays} options={[{ key: '1', label: '오늘' }, { key: '7', label: '7일' }, { key: '30', label: '30일' }, { key: '90', label: '90일' }]} />
            <Button onClick={() => list.data && downloadCsv(list.data)} disabled={!list.data?.length}><Icon name="download" size={16} /> CSV</Button>
          </>
        } />
      <div className="mb-4 w-full sm:w-80">
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="상품 · 항목으로 찾기" />
      </div>
      <Card className="overflow-hidden">
        {list.isPending ? <div className="space-y-2 p-5">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} tone="light" className="h-11" />)}</div>
          : list.isError ? <ErrorState tone="light" message={errorMessage(list.error)} onRetry={() => list.refetch()} />
            : list.data.length === 0 ? <EmptyState tone="light" title="이 기간에 변경 이력이 없습니다" />
              : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[820px] text-[14px]">
                    <thead className="bg-cream/70 text-left text-[12px] text-admin-sub">
                      <tr>
                        <th className="w-40 px-4 py-3 font-medium">시각</th>
                        <th className="w-20 px-2 py-3 font-medium">기기</th>
                        <th className="px-2 py-3 font-medium">상품</th>
                        <th className="w-36 px-2 py-3 font-medium">항목</th>
                        <th className="px-2 py-3 font-medium">변경 전 → 후</th>
                      </tr>
                    </thead>
                    <tbody>
                      {list.data.map((h) => (
                        <tr key={h.id} className="border-t border-admin-line/70">
                          <td className="px-4 py-2.5 text-admin-sub">{dateTime(h.at)}</td>
                          <td className="px-2 py-2.5">
                            <span className={cn('inline-flex h-6 items-center rounded-full px-2 text-[12px]', h.device === '시스템' ? 'bg-gold/30 text-gold-deep' : 'bg-cream')}>{h.device}</span>
                          </td>
                          <td className="px-2 py-2.5">{h.sakeId ? <Link to={`/admin/products/${h.sakeId}`} className="hover:text-gold-deep">{h.sakeName}</Link> : '-'}</td>
                          <td className="px-2 py-2.5 font-medium">{h.field}</td>
                          <td className="px-2 py-2.5"><span className="text-admin-sub">{h.before ?? '(없음)'}</span> → <b>{h.after ?? '(없음)'}</b></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
      </Card>
    </>
  )
}

function downloadCsv(rows: HistoryEntry[]) {
  const esc = (s: string | null | undefined) => '"' + (s ?? '').replace(/"/g, '""') + '"'
  const lines = [['시각', '기기', '상품', '항목', '변경 전', '변경 후'].join(',')]
  for (const h of rows) lines.push([dateTime(h.at), h.device, h.sakeName, h.field, h.before, h.after].map(esc).join(','))
  const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `변경이력-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(a.href)
}
