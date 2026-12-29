import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createMaster, deleteMaster, fetchMasters, updateMaster, type MasterUpsert } from '@/api/admin'
import { errorMessage } from '@/api/client'
import { PageHeader } from '@/components/layout/AdminShell'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { Dialog } from '@/components/ui/Dialog'
import { Button, Field, Input, Select } from '@/components/ui/Form'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import type { MasterItem, MasterKind } from '@/types'
import { cn } from '@/utils/cn'

const TABS: { key: MasterKind; label: string }[] = [
  { key: 'region', label: '지역' },
  { key: 'type', label: '종류' },
  { key: 'importer', label: '수입사' },
  { key: 'brewery', label: '양조장' },
  { key: 'rice', label: '사용쌀' },
]

/**
 * 마스터 데이터 (A-008): 지역(지방 그룹) · 종류 · 수입사 · 양조장(지역 연결) · 사용쌀.
 * 사용 상품 0개일 때만 삭제, 그 외에는 숨김. 고객 탭 · 칩에는 "사용" 상태 + 노출 상품 1개 이상인 항목만 나온다.
 */
export function MastersView() {
  const [params, setParams] = useSearchParams()
  const kind = (TABS.find((t) => t.key === params.get('tab'))?.key ?? 'region') as MasterKind
  const label = TABS.find((t) => t.key === kind)!.label
  const qc = useQueryClient()
  const toast = useToast((s) => s.show)
  const q = useQuery({ queryKey: ['admin', 'masters', kind], queryFn: () => fetchMasters(kind) })
  const regions = useQuery({ queryKey: ['admin', 'masters', 'region'], queryFn: () => fetchMasters('region'), enabled: kind === 'brewery' })
  const [editing, setEditing] = useState<{ id: number | null; v: MasterUpsert } | null>(null)
  const [confirm, setConfirm] = useState<MasterItem | null>(null)
  const [error, setError] = useState<string | null>(null)

  const refresh = () => qc.invalidateQueries({ queryKey: ['admin', 'masters'] })
  const save = useMutation({
    mutationFn: (e: { id: number | null; v: MasterUpsert }) =>
      e.id === null ? createMaster(kind, e.v).then(() => undefined) : updateMaster(kind, e.id, e.v),
    onSuccess: () => { refresh(); qc.invalidateQueries({ queryKey: ['admin', 'products'] }); setEditing(null); setError(null); toast('저장했습니다.', 'light') },
    onError: (e) => setError(errorMessage(e)),
  })
  const remove = useMutation({
    mutationFn: (id: number) => deleteMaster(kind, id),
    onSuccess: (r) => { refresh(); setConfirm(null); toast(r.message, 'light') },
    onError: (e) => { setConfirm(null); toast(errorMessage(e), 'light') },
  })
  const toUpsert = (m: MasterItem, change: Partial<MasterUpsert> = {}): MasterUpsert =>
    ({ name: m.name, nameJa: m.nameJa, province: m.province, regionId: m.regionId, sortOrder: m.sortOrder, active: m.active, ...change })

  const blank: MasterUpsert = { name: '', nameJa: null, province: kind === 'region' ? '' : null, regionId: null, sortOrder: 0, active: true }

  return (
    <>
      <PageHeader title="마스터 데이터" desc="쓰는 상품이 없으면 삭제, 있으면 숨깁니다. 숨긴 항목은 고객 탭 · 칩과 새 상품 선택지에서 빠집니다."
        actions={<Button variant="primary" onClick={() => { setError(null); setEditing({ id: null, v: blank }) }}>+ {label} 추가</Button>} />
      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Chip key={t.key} tone="light" selected={kind === t.key} onClick={() => setParams({ tab: t.key }, { replace: true })}>{t.label}</Chip>
        ))}
      </div>

      <Card className="overflow-hidden">
        {q.isPending ? <div className="space-y-2 p-5">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} tone="light" className="h-12" />)}</div>
          : q.isError ? <ErrorState tone="light" message={errorMessage(q.error)} onRetry={() => q.refetch()} />
            : q.data.length === 0 ? <EmptyState tone="light" title={`${label}이(가) 없습니다`} />
              : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-[14px]">
                    <thead className="bg-cream/70 text-left text-[12px] text-admin-sub">
                      <tr>
                        <th className="w-16 px-4 py-3 font-medium">순서</th>
                        <th className="px-2 py-3 font-medium">이름</th>
                        {kind === 'region' && <th className="px-2 py-3 font-medium">지방 그룹</th>}
                        {kind === 'brewery' && <th className="px-2 py-3 font-medium">일본어명</th>}
                        {kind === 'brewery' && <th className="px-2 py-3 font-medium">지역</th>}
                        <th className="w-24 px-2 py-3 font-medium">사용 상품</th>
                        <th className="w-20 px-2 py-3 font-medium">상태</th>
                        <th className="w-48 px-2 py-3" />
                      </tr>
                    </thead>
                    <tbody>
                      {q.data.map((m) => (
                        <tr key={m.id} className={cn('border-t border-admin-line/70', !m.active && 'text-admin-sub')}>
                          <td className="px-4 py-2.5">{m.sortOrder}</td>
                          <td className="px-2 py-2.5 font-medium">{m.name}</td>
                          {kind === 'region' && <td className="px-2 py-2.5">{m.province}</td>}
                          {kind === 'brewery' && <td className="px-2 py-2.5">{m.nameJa ?? '-'}</td>}
                          {kind === 'brewery' && <td className="px-2 py-2.5">{m.regionName ?? '-'}</td>}
                          <td className="px-2 py-2.5">{m.usage}</td>
                          <td className="px-2 py-2.5">{m.active ? '사용' : '숨김'}</td>
                          <td className="px-2 py-1.5 text-right">
                            <Button size="sm" variant="ghost" onClick={() => { setError(null); setEditing({ id: m.id, v: toUpsert(m) }) }}>수정</Button>
                            {m.active
                              ? <Button size="sm" variant="ghost" className="text-warn" onClick={() => setConfirm(m)}>{m.usage > 0 ? '숨기기' : '삭제'}</Button>
                              : <Button size="sm" variant="ghost" onClick={() => save.mutate({ id: m.id, v: toUpsert(m, { active: true }) })}>다시 사용</Button>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
      </Card>

      <Dialog open={!!editing} title={`${label} ${editing?.id === null ? '추가' : '수정'}`} onClose={() => setEditing(null)}
        footer={<><Button onClick={() => setEditing(null)}>취소</Button><Button variant="primary" disabled={save.isPending} onClick={() => editing && save.mutate(editing)}>저장</Button></>}>
        {editing && (
          <div className="space-y-4">
            <Field label="이름" required><Input autoFocus value={editing.v.name} onChange={(e) => setEditing({ ...editing, v: { ...editing.v, name: e.target.value } })} /></Field>
            {kind === 'region' && (
              <Field label="지방 그룹" required hint="예: 도호쿠, 간사이"><Input value={editing.v.province ?? ''} onChange={(e) => setEditing({ ...editing, v: { ...editing.v, province: e.target.value } })} /></Field>
            )}
            {kind === 'brewery' && (
              <>
                <Field label="일본어명"><Input value={editing.v.nameJa ?? ''} onChange={(e) => setEditing({ ...editing, v: { ...editing.v, nameJa: e.target.value || null } })} /></Field>
                <Field label="지역" required hint="바꾸면 이 양조장 상품의 생산지역도 함께 바뀝니다">
                  <Select value={editing.v.regionId ?? ''} onChange={(e) => setEditing({ ...editing, v: { ...editing.v, regionId: e.target.value ? Number(e.target.value) : null } })}>
                    <option value="">선택</option>
                    {(regions.data ?? []).filter((r) => r.active || r.id === editing.v.regionId).map((r) => <option key={r.id} value={r.id}>{r.province} · {r.name}</option>)}
                  </Select>
                </Field>
              </>
            )}
            <Field label="순서"><Input type="number" value={editing.v.sortOrder} onChange={(e) => setEditing({ ...editing, v: { ...editing.v, sortOrder: Number(e.target.value) || 0 } })} /></Field>
            {error && <p role="alert" className="rounded-xl bg-warn-bg px-3 py-2 text-[13px] text-warn">{error}</p>}
          </div>
        )}
      </Dialog>

      <Dialog open={!!confirm} title={confirm && confirm.usage > 0 ? `${label} 숨기기` : `${label} 삭제`} onClose={() => setConfirm(null)}
        footer={<><Button onClick={() => setConfirm(null)}>취소</Button><Button variant="danger" onClick={() => confirm && remove.mutate(confirm.id)}>{confirm && confirm.usage > 0 ? '숨기기' : '삭제'}</Button></>}>
        {confirm && (confirm.usage > 0
          ? <p>"{confirm.name}"은(는) 상품 {confirm.usage}개에서 쓰고 있어 삭제하지 않고 숨깁니다.</p>
          : <p>"{confirm.name}"을(를) 삭제할까요? 쓰는 상품이 없습니다.</p>)}
      </Dialog>
    </>
  )
}
