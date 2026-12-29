import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createTag, deleteTag, fetchTags, fetchTastes, saveTastes, updateTag, type TagUpsert } from '@/api/admin'
import { errorMessage } from '@/api/client'
import { PageHeader } from '@/components/layout/AdminShell'
import { Card } from '@/components/ui/Card'
import { Dialog } from '@/components/ui/Dialog'
import { Button, Field, Input, Segmented, Select, Toggle } from '@/components/ui/Form'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { TASTE_AXES, type Tag, type TagGroup, type TasteRow } from '@/types'
import { cn } from '@/utils/cn'
import { useUnsavedGuard } from '@/utils/useUnsavedGuard'
import { TAG_GROUP_LABEL } from './EditView'

type TabKey = 'tags' | 'taste'

/** 맛점수 · 태그 (A-007): 태그 마스터 / 맛점수 일괄 편집 표 */
export function TagsView() {
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') === 'tags' ? 'tags' : 'taste') as TabKey
  return (
    <>
      <PageHeader title="맛점수 · 태그" desc="맛 6축 점수와 추천 태그를 관리합니다."
        actions={<Segmented value={tab} onChange={(v) => setParams({ tab: v }, { replace: true })}
          options={[{ key: 'taste', label: '맛점수 일괄 편집' }, { key: 'tags', label: '태그 마스터' }]} />} />
      {tab === 'taste' ? <TasteTable /> : <TagMaster />}
    </>
  )
}

// ------------------------------------------------------------------ 맛점수 일괄 편집

const STEPS = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5]

function TasteTable() {
  const qc = useQueryClient()
  const toast = useToast((s) => s.show)
  const q = useQuery({ queryKey: ['admin', 'tastes'], queryFn: fetchTastes })
  const [drafts, setDrafts] = useState<Record<number, number[]>>({})
  const [onlyMissing, setOnlyMissing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const dirty = Object.keys(drafts).length
  useUnsavedGuard(dirty > 0)

  const save = useMutation({
    mutationFn: () => saveTastes(Object.entries(drafts).map(([id, taste]) => ({ sakeId: Number(id), taste }))),
    onSuccess: (rows) => {
      qc.setQueryData(['admin', 'tastes'], rows)
      qc.invalidateQueries({ queryKey: ['admin', 'products'] })
      qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] })
      toast(`${dirty}건 저장했습니다.`, 'light')
      setDrafts({})
      setError(null)
    },
    onError: (e) => setError(errorMessage(e)),
  })

  const rows = useMemo(() => (q.data ?? []).filter((r) => !onlyMissing || !r.taste), [q.data, onlyMissing])
  const missingCount = (q.data ?? []).filter((r) => !r.taste).length

  const setCell = (r: TasteRow, axis: number, v: number) => {
    const base = drafts[r.sakeId] ?? r.taste ?? [3, 3, 3, 3, 3, 3]
    setDrafts((d) => ({ ...d, [r.sakeId]: base.map((x, i) => (i === axis ? v : x)) }))
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Toggle checked={onlyMissing} onChange={setOnlyMissing} label={`맛점수 없는 상품만 (${missingCount})`} />
        <p className="text-[13px] text-admin-sub">종류순 · 1~5 (0.5 단위) · 단맛 + 드라이 ≥ 8 이면 "점검"</p>
      </div>
      {error && <p role="alert" className="mb-4 rounded-xl bg-warn-bg px-4 py-3 text-[14px] text-warn">{error}</p>}
      <Card className="overflow-hidden">
        {q.isPending ? <div className="space-y-2 p-5">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} tone="light" className="h-12" />)}</div>
          : q.isError ? <ErrorState tone="light" message={errorMessage(q.error)} onRetry={() => q.refetch()} />
            : rows.length === 0 ? <EmptyState tone="light" title="맛점수가 비어 있는 상품이 없습니다" />
              : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[960px] text-[14px]">
                    <thead className="bg-cream/70 text-left text-[12px] text-admin-sub">
                      <tr>
                        <th className="px-4 py-3 font-medium">상품</th>
                        <th className="w-32 px-2 py-3 font-medium">종류</th>
                        {TASTE_AXES.map((a) => <th key={a} className="w-[88px] px-1 py-3 text-center font-medium">{a}</th>)}
                        <th className="w-20 px-2 py-3 font-medium">점검</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => {
                        const t = drafts[r.sakeId] ?? r.taste
                        const check = t && t[0] + t[1] >= 8
                        return (
                          <tr key={r.sakeId} className={cn('border-t border-admin-line/70', drafts[r.sakeId] && 'bg-dirty')}>
                            <td className="px-4 py-2">
                              <Link to={`/admin/products/${r.sakeId}`} className="font-medium hover:text-gold-deep">{r.name}</Link>
                              <span className="ml-2 text-[12px] text-admin-sub">{r.status}</span>
                            </td>
                            <td className="px-2 py-2 text-admin-sub">{r.type ?? '-'}</td>
                            {TASTE_AXES.map((a, i) => (
                              <td key={a} className="px-1 py-2">
                                <Select aria-label={`${r.name} ${a}`} value={t ? String(t[i]) : ''} className={cn('px-2 text-center', !t && 'text-admin-sub')}
                                  onChange={(e) => setCell(r, i, Number(e.target.value))}>
                                  {!t && <option value="">-</option>}
                                  {STEPS.map((s) => <option key={s} value={s}>{s}</option>)}
                                </Select>
                              </td>
                            ))}
                            <td className="px-2 py-2">
                              {!t ? <span className="text-[12px] text-warn">없음</span>
                                : check ? <span className="inline-flex h-7 items-center rounded-full bg-warn-bg px-2.5 text-[12px] font-medium text-warn">점검</span>
                                  : null}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
      </Card>
      {dirty > 0 && (
        <div className="sticky bottom-4 z-30 mt-4 flex justify-end">
          <div className="flex items-center gap-2 rounded-full bg-primary p-2 pl-5 text-white shadow-pop">
            <span className="text-[14px]">{dirty}건 변경됨</span>
            <Button variant="ghost" className="text-gold hover:bg-white/10" onClick={() => setDrafts({})}>되돌리기</Button>
            <Button variant="gold" onClick={() => save.mutate()} disabled={save.isPending}>{save.isPending ? '저장 중…' : `${dirty}건 저장`}</Button>
          </div>
        </div>
      )}
    </>
  )
}

// ------------------------------------------------------------------ 태그 마스터

const GROUPS = Object.keys(TAG_GROUP_LABEL) as TagGroup[]

function TagMaster() {
  const qc = useQueryClient()
  const toast = useToast((s) => s.show)
  const q = useQuery({ queryKey: ['admin', 'tags'], queryFn: fetchTags })
  const [editing, setEditing] = useState<{ id: number | null; v: TagUpsert } | null>(null)
  const [confirm, setConfirm] = useState<Tag | null>(null)
  const [error, setError] = useState<string | null>(null)

  const refresh = () => qc.invalidateQueries({ queryKey: ['admin', 'tags'] })
  const save = useMutation({
    mutationFn: (e: { id: number | null; v: TagUpsert }) => (e.id === null ? createTag(e.v).then(() => undefined) : updateTag(e.id, e.v)),
    onSuccess: () => { refresh(); setEditing(null); setError(null); toast('저장했습니다.', 'light') },
    onError: (e) => setError(errorMessage(e)),
  })
  const remove = useMutation({
    mutationFn: (id: number) => deleteTag(id),
    onSuccess: (r) => { refresh(); setConfirm(null); toast(r.message, 'light') },
    onError: (e) => { setConfirm(null); toast(errorMessage(e), 'light') },
  })
  const quick = (t: Tag, change: Partial<TagUpsert>) =>
    save.mutate({ id: t.id, v: { name: t.name, grp: t.grp, visible: t.visible, sortOrder: t.sortOrder, active: t.active, ...change } })

  return (
    <>
      <div className="mb-4 flex justify-end">
        <Button variant="primary" onClick={() => { setError(null); setEditing({ id: null, v: { name: '', grp: 'STYLE', visible: true, sortOrder: 0, active: true } }) }}>
          + 태그 추가
        </Button>
      </div>
      {q.isPending ? <Skeleton tone="light" className="h-96 rounded-card" />
        : q.isError ? <Card><ErrorState tone="light" message={errorMessage(q.error)} onRetry={() => q.refetch()} /></Card>
          : (
            <div className="grid gap-4 lg:grid-cols-2">
              {GROUPS.map((g) => {
                const list = q.data.filter((t) => t.grp === g)
                return (
                  <Card key={g} className="p-5">
                    <h2 className="text-[15px] font-bold">{TAG_GROUP_LABEL[g]} <span className="text-[13px] font-normal text-admin-sub">{list.length}</span></h2>
                    {list.length === 0 ? <p className="mt-3 text-[14px] text-admin-sub">태그가 없습니다.</p> : (
                      <ul className="mt-2 divide-y divide-admin-line">
                        {list.map((t) => (
                          <li key={t.id} className={cn('flex flex-wrap items-center gap-2 py-1.5', !t.active && 'opacity-55')}>
                            <span className="w-8 text-[12px] text-admin-sub">{t.sortOrder}</span>
                            <span className="min-w-0 flex-1 font-medium">{t.name}{!t.active && ' (숨김)'}</span>
                            <span className="text-[12px] text-admin-sub">상품 {t.usage}</span>
                            <Toggle checked={t.visible} onChange={(v) => quick(t, { visible: v })} label="고객 칩" />
                            <Button size="sm" variant="ghost" onClick={() => { setError(null); setEditing({ id: t.id, v: { name: t.name, grp: t.grp, visible: t.visible, sortOrder: t.sortOrder, active: t.active } }) }}>수정</Button>
                            {t.active
                              ? <Button size="sm" variant="ghost" className="text-warn" onClick={() => setConfirm(t)}>{t.usage > 0 ? '숨기기' : '삭제'}</Button>
                              : <Button size="sm" variant="ghost" onClick={() => quick(t, { active: true })}>다시 사용</Button>}
                          </li>
                        ))}
                      </ul>
                    )}
                  </Card>
                )
              })}
            </div>
          )}

      <Dialog open={!!editing} title={editing?.id === null ? '태그 추가' : '태그 수정'} onClose={() => setEditing(null)}
        footer={<><Button onClick={() => setEditing(null)}>취소</Button><Button variant="primary" disabled={save.isPending} onClick={() => editing && save.mutate(editing)}>저장</Button></>}>
        {editing && (
          <div className="space-y-4">
            <Field label="이름" required><Input autoFocus value={editing.v.name} maxLength={40} onChange={(e) => setEditing({ ...editing, v: { ...editing.v, name: e.target.value } })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="그룹">
                <Select value={editing.v.grp} onChange={(e) => setEditing({ ...editing, v: { ...editing.v, grp: e.target.value as TagGroup } })}>
                  {GROUPS.map((g) => <option key={g} value={g}>{TAG_GROUP_LABEL[g]}</option>)}
                </Select>
              </Field>
              <Field label="순서"><Input type="number" value={editing.v.sortOrder} onChange={(e) => setEditing({ ...editing, v: { ...editing.v, sortOrder: Number(e.target.value) || 0 } })} /></Field>
            </div>
            <Toggle checked={editing.v.visible} onChange={(v) => setEditing({ ...editing, v: { ...editing.v, visible: v } })} label="고객 화면 칩에 보이기" />
            {error && <p role="alert" className="rounded-xl bg-warn-bg px-3 py-2 text-[13px] text-warn">{error}</p>}
          </div>
        )}
      </Dialog>

      <Dialog open={!!confirm} title={confirm && confirm.usage > 0 ? '태그 숨기기' : '태그 삭제'} onClose={() => setConfirm(null)}
        footer={<><Button onClick={() => setConfirm(null)}>취소</Button><Button variant="danger" onClick={() => confirm && remove.mutate(confirm.id)}>{confirm && confirm.usage > 0 ? '숨기기' : '삭제'}</Button></>}>
        {confirm && (confirm.usage > 0
          ? <p>"{confirm.name}" 태그는 상품 {confirm.usage}개에서 쓰고 있어 삭제하지 않고 숨깁니다. 숨긴 태그는 새 상품에 고를 수 없습니다.</p>
          : <p>"{confirm.name}" 태그를 삭제할까요? 쓰는 상품이 없습니다.</p>)}
      </Dialog>
    </>
  )
}
