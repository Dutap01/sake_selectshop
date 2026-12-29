import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import QRCode from 'qrcode'
import { fetchQr, fetchSettings, issueQr } from '@/api/admin'
import { errorMessage } from '@/api/client'
import { PageHeader } from '@/components/layout/AdminShell'
import { Card } from '@/components/ui/Card'
import { Dialog } from '@/components/ui/Dialog'
import { Button, Input, Segmented } from '@/components/ui/Form'
import { Icon } from '@/components/ui/Icon'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import type { PriceMode, QrItem } from '@/types'
import { cn } from '@/utils/cn'

const PER_PAGE = 12 // A4 3 × 4

/**
 * QR 출력 (A-011): 진열대용(소매) / 테이블용(매장) 선택 → 상품 선택 → A4 라벨(3×4) 인쇄 · PDF 저장.
 * 라벨: 갈색 바탕 + QR + 상품명 + 안내. 가격은 인쇄하지 않는다.
 * 주소는 /s/{id}?c={코드} (id 기반이라 상품명이 바뀌어도 그대로). 코드 ↔ 모드는 서버에만 있다.
 * 코드를 재발급하면 예전 QR 은 기본 모드로 열린다.
 */
export function QrView() {
  const qc = useQueryClient()
  const toast = useToast((s) => s.show)
  const settings = useQuery({ queryKey: ['admin', 'settings'], queryFn: fetchSettings })
  const tableEnabled = settings.data?.['qr.table_enabled'] !== 'false'
  const [mode, setMode] = useState<PriceMode>('RETAIL')
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [search, setSearch] = useState('')
  const [labels, setLabels] = useState<QrItem[]>([])
  const [confirmReissue, setConfirmReissue] = useState(false)
  const list = useQuery({ queryKey: ['admin', 'qr', mode], queryFn: () => fetchQr(mode) })

  useEffect(() => { setSelected(new Set()); setLabels([]) }, [mode])
  useEffect(() => { if (!tableEnabled && mode === 'DINE') setMode('RETAIL') }, [tableEnabled, mode])

  const issue = useMutation({
    mutationFn: (reissue: boolean) => issueQr([...selected], mode, reissue),
    onSuccess: (items, reissue) => {
      setLabels(items)
      qc.invalidateQueries({ queryKey: ['admin', 'qr', mode] })
      setConfirmReissue(false)
      toast(reissue ? `${items.length}개 코드를 새로 만들었습니다. 예전 QR 은 기본 모드로 열립니다.` : `${items.length}개 라벨을 준비했습니다.`, 'light')
    },
    onError: (e) => { setConfirmReissue(false); toast(errorMessage(e), 'light') },
  })

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (list.data ?? []).filter((r) => !q || r.name.toLowerCase().includes(q) || r.nameJa?.toLowerCase().includes(q))
  }, [list.data, search])
  const allChecked = rows.length > 0 && rows.every((r) => selected.has(r.sakeId))
  const toggle = (id: number) => setSelected((s) => {
    const n = new Set(s)
    if (n.has(id)) n.delete(id)
    else n.add(id)
    return n
  })

  return (
    <>
      <PageHeader title="QR 출력" desc="진열대 QR 은 소매가, 테이블 QR 은 매장가로 상품 상세를 엽니다. 라벨에는 가격을 인쇄하지 않습니다."
        actions={<Segmented value={mode} onChange={setMode}
          options={tableEnabled ? [{ key: 'RETAIL', label: '진열대용 (소매)' }, { key: 'DINE', label: '테이블용 (매장)' }] : [{ key: 'RETAIL', label: '진열대용 (소매)' }]} />} />

      <div className="grid gap-4 xl:grid-cols-[1fr_420px]">
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 border-b border-admin-line p-4">
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="상품 이름" className="w-60" />
            <span className="text-[14px] text-admin-sub">{selected.size}개 선택</span>
            <div className="ml-auto flex gap-2">
              <Button onClick={() => setConfirmReissue(true)} disabled={!selected.size || issue.isPending}>코드 재발급</Button>
              <Button variant="primary" onClick={() => issue.mutate(false)} disabled={!selected.size || issue.isPending}>
                <Icon name="qr" size={17} /> 라벨 만들기
              </Button>
            </div>
          </div>
          {list.isPending ? <div className="space-y-2 p-5">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} tone="light" className="h-11" />)}</div>
            : list.isError ? <ErrorState tone="light" message={errorMessage(list.error)} onRetry={() => list.refetch()} />
              : rows.length === 0 ? <EmptyState tone="light" title="QR 을 만들 상품이 없습니다" desc="비노출 상품은 목록에 나오지 않습니다." />
                : (
                  <div className="max-h-[70vh] overflow-auto">
                    <table className="w-full text-[14px]">
                      <thead className="sticky top-0 bg-cream text-left text-[12px] text-admin-sub">
                        <tr>
                          <th className="w-12 px-4 py-3"><input type="checkbox" className="h-5 w-5 accent-primary" checked={allChecked} aria-label="전체 선택"
                            onChange={() => setSelected(allChecked ? new Set() : new Set(rows.map((r) => r.sakeId)))} /></th>
                          <th className="px-2 py-3 font-medium">상품</th>
                          <th className="w-24 px-2 py-3 font-medium">상태</th>
                          <th className="w-32 px-2 py-3 font-medium">코드</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((r) => (
                          <tr key={r.sakeId} className="cursor-pointer border-t border-admin-line/70 hover:bg-cream/50" onClick={() => toggle(r.sakeId)}>
                            <td className="px-4 py-2.5"><input type="checkbox" className="h-5 w-5 accent-primary" checked={selected.has(r.sakeId)} readOnly aria-label={`${r.name} 선택`} /></td>
                            <td className="px-2 py-2.5"><span className="font-medium">{r.name}</span> <span className="text-[12px] text-admin-sub">{r.nameJa}</span></td>
                            <td className="px-2 py-2.5 text-admin-sub">{r.status}</td>
                            <td className="px-2 py-2.5 font-mono text-[13px]">{r.code ?? <span className="text-admin-sub">없음</span>}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
        </Card>

        <Card className="self-start p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-bold">라벨 미리보기 <span className="text-[13px] font-normal text-admin-sub">{labels.length}장 · A4 {Math.ceil(labels.length / PER_PAGE)}쪽</span></h2>
            <Button variant="primary" size="sm" disabled={!labels.length} onClick={() => window.print()}><Icon name="print" size={16} /> 인쇄 · PDF</Button>
          </div>
          <p className="mt-1 text-[12px] text-admin-sub">인쇄 창에서 "PDF 로 저장"을 고르면 A4 PDF 가 됩니다.</p>
          {labels.length === 0 ? <EmptyState tone="light" title="상품을 골라 라벨을 만드세요" /> : (
            <div className="mt-4 grid max-h-[60vh] grid-cols-3 gap-2 overflow-auto rounded-xl bg-cream p-2">
              {labels.map((l) => <Label key={l.sakeId} item={l} mode={mode} small />)}
            </div>
          )}
        </Card>
      </div>

      {/* 인쇄 전용: A4 3×4 */}
      <div className="print-area print-only">
        {Array.from({ length: Math.ceil(labels.length / PER_PAGE) }, (_, p) => (
          <div key={p} className="label-sheet">
            {labels.slice(p * PER_PAGE, (p + 1) * PER_PAGE).map((l) => <Label key={l.sakeId} item={l} mode={mode} />)}
          </div>
        ))}
      </div>

      <Dialog open={confirmReissue} title="QR 코드 재발급" onClose={() => setConfirmReissue(false)}
        footer={<><Button onClick={() => setConfirmReissue(false)}>취소</Button><Button variant="danger" onClick={() => issue.mutate(true)}>재발급</Button></>}>
        선택한 {selected.size}개 상품의 {mode === 'RETAIL' ? '진열대용' : '테이블용'} 코드를 새로 만듭니다.
        이미 붙인 예전 QR 은 계속 열리지만, 가격은 관리자 기본 모드로 보입니다. 새 라벨로 바꿔 붙이세요.
      </Dialog>
    </>
  )
}

function Label({ item, mode, small }: { item: QrItem; mode: PriceMode; small?: boolean }) {
  const [src, setSrc] = useState<string | null>(null)
  const url = item.path ? window.location.origin + item.path : null
  useEffect(() => {
    if (!url) return
    QRCode.toDataURL(url, { margin: 1, width: 360, errorCorrectionLevel: 'M', color: { dark: '#231B07', light: '#F3EEE6' } })
      .then(setSrc).catch(() => setSrc(null))
  }, [url])
  return (
    <div className={cn('label-card flex flex-col items-center justify-center overflow-hidden rounded-lg bg-[#231B07] text-center text-[#ECECEC]',
      small ? 'aspect-[3/4] p-2' : 'h-full p-[5mm]')}>
      <p className={cn('tracking-[0.3em] text-[#C9B38A]', small ? 'text-[6px]' : 'text-[7pt]')}>SAKE SELECT</p>
      <div className={cn('mt-1 rounded bg-[#F3EEE6] p-1', small ? 'w-[62%]' : 'w-[30mm]')}>
        {src ? <img src={src} alt="" className="block w-full" /> : <div className="aspect-square" />}
      </div>
      <p className={cn('mt-1.5 line-clamp-2 font-serif leading-tight', small ? 'text-[9px]' : 'text-[11pt]')}>{item.name}</p>
      {item.nameJa && <p className={cn('truncate text-[#A6A6A6]', small ? 'text-[7px]' : 'text-[7.5pt]')}>{item.nameJa}</p>}
      <p className={cn('mt-1 text-[#C9B38A]', small ? 'text-[6px]' : 'text-[7pt]')}>
        {mode === 'RETAIL' ? '휴대폰 카메라로 찍으면 맛 · 이야기를 볼 수 있어요' : '찍으면 이 사케의 맛 · 이야기를 볼 수 있어요'}
      </p>
    </div>
  )
}
