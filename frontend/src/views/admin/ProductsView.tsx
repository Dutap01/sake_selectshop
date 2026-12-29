import { useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchAdminProducts, fetchSettings, importCsv, saveBulk } from '@/api/admin'
import { errorMessage } from '@/api/client'
import { PageHeader } from '@/components/layout/AdminShell'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { Dialog } from '@/components/ui/Dialog'
import { Button, Input, Select } from '@/components/ui/Form'
import { Icon } from '@/components/ui/Icon'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States'
import { STATUS_LABEL, STATUS_ORDER, StatusPill } from '@/components/ui/StatusPill'
import { useToast } from '@/components/ui/Toast'
import type { AdminProduct, BulkItem, ImportResult, PriceMode, SaleStatus, StockReason } from '@/types'
import { cn } from '@/utils/cn'
import { dineFromRetail } from '@/utils/price'
import { useUnsavedGuard } from '@/utils/useUnsavedGuard'

/** 시연 모드엔 백엔드가 없으므로 CSV 양식(머리글 한 줄)을 브라우저에서 만든다 — 머리글은 backend CsvImportService.HEADERS 와 같게 */
const CSV_HEADERS = '제품명,일본어명,양조장,지역,종류,수입사,사용쌀,정미율,도수,용량,일본주도,산도,한줄문구,상세설명,테이스팅노트,테이스팅키워드,단맛,드라이,산미,감칠맛,바디,향,태그,어울리는음식,추천온도,매장가,소매가,재고,판매상태,재입고예정일,기프트박스,직원추천'
const TEMPLATE_HREF = import.meta.env.VITE_DEMO === '1'
  ? 'data:text/csv;charset=utf-8,' + encodeURIComponent('\uFEFF' + CSV_HEADERS + '\r\n')
  : '/api/admin/products/import-template'

/** 표에서 고친 값 (저장 전) */
interface Draft {
  dinePrice: number | null
  retailPrice: number | null
  status: SaleStatus
  restockDate: string | null
  stockDelta: number
  /** 재고를 줄일 때 사유. SALE 은 판매 모드(매장 · 소매)까지 고른다 */
  reason: ReduceReason
}

/** 재고 감소 사유 (기본: 판매) */
type ReduceReason = 'SALE_DINE' | 'SALE_RETAIL' | 'DAMAGE' | 'TASTING' | 'ADJUST'
const REDUCE_OPTIONS: { key: ReduceReason; label: string }[] = [
  { key: 'SALE_DINE', label: '판매 (매장가)' },
  { key: 'SALE_RETAIL', label: '판매 (소매가)' },
  { key: 'DAMAGE', label: '파손' },
  { key: 'TASTING', label: '시음' },
  { key: 'ADJUST', label: '조정' },
]

function toReason(r: ReduceReason): { reason: StockReason; saleMode: PriceMode | null } {
  if (r === 'SALE_DINE') return { reason: 'SALE', saleMode: 'DINE' }
  if (r === 'SALE_RETAIL') return { reason: 'SALE', saleMode: 'RETAIL' }
  return { reason: r, saleMode: null }
}

type FilterKey = 'all' | 'onsale' | 'soldout' | 'low' | 'restock' | 'ended' | 'incomplete'

/** 고객 화면 결과 (계산값): 판매중 AND 재고 ≤ 0 → SOLD OUT */
export function viewOf(status: SaleStatus, stock: number): SaleStatus {
  return status === 'ON_SALE' && stock <= 0 ? 'SOLD_OUT' : status
}

function initialDraft(p: AdminProduct): Draft {
  return { dinePrice: p.dinePrice, retailPrice: p.retailPrice, status: p.status, restockDate: p.restockDate, stockDelta: 0, reason: 'SALE_DINE' }
}

function isDirty(p: AdminProduct, d: Draft | undefined): boolean {
  if (!d) return false
  return d.dinePrice !== p.dinePrice || d.retailPrice !== p.retailPrice || d.status !== p.status ||
    (d.restockDate ?? null) !== (p.restockDate ?? null) || d.stockDelta !== 0
}

function parsePrice(v: string): number | null {
  const n = v.replace(/[^\d]/g, '')
  return n === '' ? null : Number(n)
}

/**
 * 상품 관리 (A-003): 재고 · 가격 · 상태 통합 표.
 * 표에서 바로 고치고 "n건 저장". 고친 행은 연한 갈색. 여러 개 선택 → 상태 일괄 변경 · 매장가 = 소매가 × 배율.
 */
export function ProductsView() {
  const [params, setParams] = useSearchParams()
  const filter = (params.get('filter') ?? 'all') as FilterKey
  const query = params.get('q') ?? ''
  const qc = useQueryClient()
  const toast = useToast((s) => s.show)

  const list = useQuery({ queryKey: ['admin', 'products'], queryFn: fetchAdminProducts })
  const settings = useQuery({ queryKey: ['admin', 'settings'], queryFn: fetchSettings })
  const threshold = Number(settings.data?.['stock.low_threshold'] ?? 3)

  const [drafts, setDrafts] = useState<Record<number, Draft>>({})
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [bulkStatus, setBulkStatus] = useState<SaleStatus | ''>('')
  const [ratio, setRatio] = useState('1.3')
  const [error, setError] = useState<string | null>(null)
  const [importResult, setImportResult] = useState<ImportResult | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const rows = useMemo(() => list.data ?? [], [list.data])
  const dirtyIds = rows.filter((p) => isDirty(p, drafts[p.id])).map((p) => p.id)
  useUnsavedGuard(dirtyIds.length > 0)

  const counts = useMemo(() => {
    const c: Record<FilterKey, number> = { all: rows.length, onsale: 0, soldout: 0, low: 0, restock: 0, ended: 0, incomplete: 0 }
    for (const p of rows) for (const k of filterKeys(p, threshold)) c[k]++
    return c
  }, [rows, threshold])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return rows.filter((p) => (filter === 'all' || filterKeys(p, threshold).includes(filter)) &&
      (!q || [p.name, p.nameJa, p.brewery].some((s) => s?.toLowerCase().includes(q))))
  }, [rows, filter, query, threshold])

  const setParam = (k: string, v: string | null) => {
    const next = new URLSearchParams(params)
    if (v) next.set(k, v)
    else next.delete(k)
    setParams(next, { replace: true })
  }

  const draftOf = (p: AdminProduct) => drafts[p.id] ?? initialDraft(p)
  const patch = (p: AdminProduct, change: Partial<Draft>) =>
    setDrafts((ds) => ({ ...ds, [p.id]: { ...(ds[p.id] ?? initialDraft(p)), ...change } }))

  const save = useMutation({
    mutationFn: () => {
      const items: BulkItem[] = rows.filter((p) => dirtyIds.includes(p.id)).map((p) => {
        const d = draftOf(p)
        const r = d.stockDelta < 0 ? toReason(d.reason) : { reason: d.stockDelta > 0 ? 'RESTOCK' as const : null, saleMode: null }
        return {
          id: p.id, dinePrice: d.dinePrice, retailPrice: d.retailPrice, status: d.status,
          restockDate: d.status === 'RESTOCK_SOON' ? d.restockDate : null,
          stockDelta: d.stockDelta || null, reason: r.reason, saleMode: r.saleMode,
        }
      })
      return saveBulk(items)
    },
    onSuccess: (data) => {
      const n = dirtyIds.length
      qc.setQueryData(['admin', 'products'], data)
      qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] })
      setDrafts({})
      setError(null)
      toast(`${n}건 저장했습니다.`, 'light')
    },
    onError: (e) => setError(errorMessage(e)),
  })

  const doImport = useMutation({
    mutationFn: (file: File) => importCsv(file),
    onSuccess: (r) => {
      setImportResult(r)
      qc.invalidateQueries({ queryKey: ['admin', 'products'] })
    },
    onError: (e) => setError(errorMessage(e)),
  })

  const allChecked = visible.length > 0 && visible.every((p) => selected.has(p.id))
  const toggleAll = () => setSelected(allChecked ? new Set() : new Set(visible.map((p) => p.id)))
  const toggle = (id: number) => setSelected((s) => {
    const n = new Set(s)
    if (n.has(id)) n.delete(id)
    else n.add(id)
    return n
  })

  const applyBulkStatus = () => {
    if (!bulkStatus) return
    rows.filter((p) => selected.has(p.id)).forEach((p) => patch(p, { status: bulkStatus }))
  }
  const applyRatio = () => {
    const r = Number(ratio)
    let skipped = 0
    rows.filter((p) => selected.has(p.id)).forEach((p) => {
      const retail = draftOf(p).retailPrice
      const dine = dineFromRetail(retail, r)
      if (dine === null) skipped++
      else patch(p, { dinePrice: dine })
    })
    if (skipped) toast(`소매가가 없는 ${skipped}개는 건너뛰었습니다.`, 'light')
  }

  const FILTERS: { key: FilterKey; label: string }[] = [
    { key: 'all', label: '전체' },
    { key: 'onsale', label: '판매중' },
    { key: 'soldout', label: 'SOLD OUT' },
    { key: 'low', label: `재고 ${threshold}병 이하` },
    { key: 'restock', label: '재입고 예정' },
    { key: 'ended', label: '시즌 종료 · 비노출' },
    { key: 'incomplete', label: '정보 미완성' },
  ]

  return (
    <>
      <PageHeader title="상품 관리" desc="재고 · 가격 · 판매상태를 표에서 바로 고치고 한 번에 저장합니다. 상품은 지우지 않고 판매상태로 노출만 바꿉니다."
        actions={
          <>
            <a href={TEMPLATE_HREF} download="sake_import_template.csv" className="inline-flex h-11 items-center gap-1.5 rounded-full px-3 text-[14px] text-gold-deep hover:underline">
              <Icon name="download" size={16} /> CSV 양식
            </a>
            <Button onClick={() => fileRef.current?.click()} disabled={doImport.isPending}>
              <Icon name="upload" size={17} /> {doImport.isPending ? '가져오는 중…' : 'CSV 가져오기'}
            </Button>
            <input ref={fileRef} type="file" accept=".csv,text/csv" hidden
              onChange={(e) => { const f = e.target.files?.[0]; if (f) doImport.mutate(f); e.target.value = '' }} />
            <Link to="/admin/products/new" className="inline-flex h-11 items-center gap-1.5 rounded-full bg-primary px-5 text-[15px] font-medium text-white hover:bg-[#3a2d10]">
              <Icon name="plus" size={17} /> 상품 등록
            </Link>
          </>
        } />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => (
          <Chip key={f.key} tone="light" size="sm" selected={filter === f.key} count={counts[f.key]}
            onClick={() => setParam('filter', f.key === 'all' ? null : f.key)}>{f.label}</Chip>
        ))}
        <div className="relative ml-auto w-full sm:w-72">
          <Icon name="search" size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-admin-sub" />
          <Input value={query} onChange={(e) => setParam('q', e.target.value || null)} placeholder="이름 · 일본어명 · 양조장" className="pl-9" />
        </div>
      </div>

      {selected.size > 0 && (
        <Card className="mb-4 flex flex-wrap items-center gap-3 p-4">
          <span className="text-[14px] font-bold">{selected.size}개 선택</span>
          <Select value={bulkStatus} onChange={(e) => setBulkStatus(e.target.value as SaleStatus | '')} className="w-40">
            <option value="">상태 선택</option>
            {STATUS_ORDER.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </Select>
          <Button size="sm" onClick={applyBulkStatus} disabled={!bulkStatus}>상태 일괄 변경</Button>
          <span className="mx-1 h-6 w-px bg-admin-line" />
          <span className="text-[14px]">매장가 = 소매가 ×</span>
          <Input type="number" step="0.05" min="0.5" value={ratio} onChange={(e) => setRatio(e.target.value)} className="w-24" />
          <Button size="sm" onClick={applyRatio}>적용 (1,000원 반올림)</Button>
          <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>선택 해제</Button>
        </Card>
      )}

      {error && (
        <p role="alert" className="mb-4 flex items-center justify-between gap-3 rounded-xl bg-warn-bg px-4 py-3 text-[14px] text-warn">
          {error}
          <button type="button" onClick={() => setError(null)} aria-label="닫기"><Icon name="close" size={16} /></button>
        </p>
      )}

      <Card className="overflow-hidden">
        {list.isPending ? (
          <div className="space-y-2 p-5">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} tone="light" className="h-14" />)}</div>
        ) : list.isError ? (
          <ErrorState tone="light" message={errorMessage(list.error)} onRetry={() => list.refetch()} />
        ) : visible.length === 0 ? (
          <EmptyState tone="light" title="조건에 맞는 상품이 없습니다"
            action={<Button onClick={() => setParams(new URLSearchParams(), { replace: true })}>필터 지우기</Button>} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1120px] text-[14px]">
              <thead className="bg-cream/70 text-left text-[12px] text-admin-sub">
                <tr>
                  <th className="w-12 px-4 py-3"><input type="checkbox" className="h-5 w-5 accent-primary" checked={allChecked} onChange={toggleAll} aria-label="전체 선택" /></th>
                  <th className="px-2 py-3 font-medium">상품</th>
                  <th className="w-32 px-2 py-3 font-medium">소매가</th>
                  <th className="w-32 px-2 py-3 font-medium">매장가</th>
                  <th className="w-[200px] px-2 py-3 font-medium">재고</th>
                  <th className="w-40 px-2 py-3 font-medium">판매상태</th>
                  <th className="w-28 px-2 py-3 font-medium">고객 화면</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((p) => {
                  const d = draftOf(p)
                  const dirty = isDirty(p, drafts[p.id])
                  const stock = p.stock + d.stockDelta
                  const view = viewOf(d.status, stock)
                  return (
                    <tr key={p.id} className={cn('border-t border-admin-line/70 align-top', dirty && 'bg-dirty')}>
                      <td className="px-4 py-3"><input type="checkbox" className="mt-3 h-5 w-5 accent-primary" checked={selected.has(p.id)} onChange={() => toggle(p.id)} aria-label={`${p.name} 선택`} /></td>
                      <td className="px-2 py-3">
                        <Link to={`/admin/products/${p.id}`} className="flex items-center gap-3 hover:text-gold-deep">
                          <span className="h-14 w-11 shrink-0 overflow-hidden rounded-lg bg-[#F3EEE6]">
                            {p.photo && <img src={p.photo} alt="" className="h-full w-full object-cover" />}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate font-medium">{p.name}</span>
                            <span className="block truncate text-[12px] text-admin-sub">{[p.type, p.brewery, p.region].filter(Boolean).join(' · ')}</span>
                            {p.missing.length > 0 && <span className="mt-0.5 block truncate text-[12px] text-warn">미완성: {p.missing.join(', ')}</span>}
                          </span>
                        </Link>
                      </td>
                      <td className="px-2 py-3">
                        <Input inputMode="numeric" aria-label="소매가" value={d.retailPrice?.toLocaleString('ko-KR') ?? ''} placeholder="-"
                          onChange={(e) => patch(p, { retailPrice: parsePrice(e.target.value) })} className="text-right" />
                      </td>
                      <td className="px-2 py-3">
                        <Input inputMode="numeric" aria-label="매장가" value={d.dinePrice?.toLocaleString('ko-KR') ?? ''} placeholder="-"
                          onChange={(e) => patch(p, { dinePrice: parsePrice(e.target.value) })} className="text-right" />
                      </td>
                      <td className="px-2 py-3">
                        <div className="flex items-center gap-1">
                          <button type="button" aria-label="재고 1 줄이기" disabled={stock <= 0}
                            onClick={() => patch(p, { stockDelta: d.stockDelta - 1 })}
                            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-admin-line bg-white disabled:opacity-30">
                            <Icon name="minus" size={18} />
                          </button>
                          <Input inputMode="numeric" aria-label="재고" value={String(stock)} className={cn('w-16 text-center font-bold', stock <= 0 && 'text-warn')}
                            onChange={(e) => {
                              const n = parsePrice(e.target.value)
                              patch(p, { stockDelta: (n ?? 0) - p.stock })
                            }} />
                          <button type="button" aria-label="재고 1 늘리기" onClick={() => patch(p, { stockDelta: d.stockDelta + 1 })}
                            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-admin-line bg-white">
                            <Icon name="plus" size={18} />
                          </button>
                        </div>
                        {d.stockDelta !== 0 && (
                          <div className="mt-1.5 text-[12px] text-admin-sub">
                            {d.stockDelta > 0 ? `입고 +${d.stockDelta}` : (
                              <Select aria-label="줄인 사유" value={d.reason} className="h-11 text-[14px]"
                                onChange={(e) => patch(p, { reason: e.target.value as ReduceReason })}>
                                {REDUCE_OPTIONS.map((o) => <option key={o.key} value={o.key}>{o.label} {d.stockDelta}</option>)}
                              </Select>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-2 py-3">
                        <Select aria-label="판매상태" value={d.status} onChange={(e) => patch(p, { status: e.target.value as SaleStatus })}>
                          {STATUS_ORDER.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                        </Select>
                        {d.status === 'RESTOCK_SOON' && (
                          <Input type="date" aria-label="재입고 예정일" value={d.restockDate ?? ''} className="mt-1.5"
                            onChange={(e) => patch(p, { restockDate: e.target.value || null })} />
                        )}
                      </td>
                      <td className="px-2 py-3 pt-5">
                        <StatusPill status={view} />
                        {view !== d.status && <p className="mt-1 text-[11px] text-admin-sub">재고 0 → 자동</p>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {dirtyIds.length > 0 && (
        <div className="sticky bottom-4 z-30 mt-4 flex justify-end">
          <div className="flex items-center gap-2 rounded-full bg-primary p-2 pl-5 text-white shadow-pop">
            <span className="text-[14px]">{dirtyIds.length}건 변경됨</span>
            <Button variant="ghost" className="text-gold hover:bg-white/10" onClick={() => { setDrafts({}); setError(null) }}>되돌리기</Button>
            <Button variant="gold" onClick={() => save.mutate()} disabled={save.isPending}>
              {save.isPending ? '저장 중…' : `${dirtyIds.length}건 저장`}
            </Button>
          </div>
        </div>
      )}

      <Dialog open={!!importResult} title="CSV 가져오기 결과" onClose={() => setImportResult(null)} wide
        footer={<Button variant="primary" onClick={() => setImportResult(null)}>확인</Button>}>
        {importResult && (
          <>
            <p>새로 등록 <b>{importResult.created}</b> · 수정 <b>{importResult.updated}</b> · 실패 <b className={importResult.failed ? 'text-warn' : ''}>{importResult.failed}</b></p>
            {importResult.messages.length > 0 && (
              <ul className="mt-4 max-h-72 space-y-1 overflow-auto rounded-xl bg-cream p-3 text-[13px]">
                {importResult.messages.map((m, i) => (
                  <li key={i}><b>{m.line}행</b> {m.name && `(${m.name})`} {m.message}</li>
                ))}
              </ul>
            )}
          </>
        )}
      </Dialog>
    </>
  )
}

function filterKeys(p: AdminProduct, threshold: number): FilterKey[] {
  const out: FilterKey[] = []
  if (p.view === 'ON_SALE') out.push('onsale')
  if (p.view === 'SOLD_OUT') out.push('soldout')
  if (p.status === 'ON_SALE' && p.stock > 0 && p.stock <= threshold) out.push('low')
  if (p.status === 'RESTOCK_SOON') out.push('restock')
  if (p.status === 'SEASON_END' || p.status === 'HIDDEN') out.push('ended')
  if (p.missing.length > 0) out.push('incomplete')
  return out
}
