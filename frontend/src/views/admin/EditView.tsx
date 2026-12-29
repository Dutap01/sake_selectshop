import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createMaster, createProduct, fetchAdminProduct, fetchMasters, fetchTags, removePhoto, setMainPhoto, updateProduct, uploadPhotos,
} from '@/api/admin'
import { errorMessage } from '@/api/client'
import { PageHeader } from '@/components/layout/AdminShell'
import { Card, CardTitle } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { Button, Field, Input, Select, Textarea, Toggle } from '@/components/ui/Form'
import { Icon } from '@/components/ui/Icon'
import { ErrorState, Skeleton } from '@/components/ui/States'
import { STATUS_LABEL, STATUS_ORDER, StatusPill } from '@/components/ui/StatusPill'
import { TasteRadar } from '@/components/ui/TasteRadar'
import { TasteSlider } from '@/components/ui/TasteSlider'
import { useToast } from '@/components/ui/Toast'
import { bottleImage } from '@/components/ui/Bottle'
import { TASTE_AXES, type MasterItem, type MasterKind, type PhotoView, type ProductForm, type SaleStatus, type TagGroup } from '@/types'
import { cn } from '@/utils/cn'
import { won } from '@/utils/format'
import { useUnsavedGuard } from '@/utils/useUnsavedGuard'
import { viewOf } from './ProductsView'

const EMPTY: ProductForm = {
  name: '', nameJa: null, breweryId: null, regionId: null, typeId: null, importerId: null, riceId: null,
  polishingRatio: null, abv: null, volumeMl: 720, smv: null, acidity: null, tagline: null, description: null, tastingNote: null,
  tastingKeywords: [], foodPairing: [], serveTemps: [], taste: null, tagIds: [], dinePrice: null, retailPrice: null,
  stock: 0, status: 'HIDDEN', restockDate: null, giftBox: false, staffPick: false,
}

const MAX_PHOTOS = 5
const TEMPS = ['차갑게', '상온', '따뜻하게']
/** 고객에게 보이는 상태는 필수 항목이 모두 있어야 저장된다 */
const NEEDS_COMPLETE: SaleStatus[] = ['ON_SALE', 'SOLD_OUT', 'RESTOCK_SOON']
export const TAG_GROUP_LABEL: Record<TagGroup, string> = { STYLE: '스타일', PAIRING: '페어링', TARGET: '대상', SEASON: '시즌', ETC: '기타' }

/** 필수 항목 중 비어 있는 것 (9장, 서버 AdminProductService.missing 과 같은 규칙) */
export function missingFields(f: ProductForm, photoCount: number): string[] {
  const m: string[] = []
  if (!f.name.trim()) m.push('제품명')
  if (!f.nameJa?.trim()) m.push('일본어명')
  if (photoCount === 0) m.push('제품 사진')
  if (!f.breweryId) m.push('양조장')
  if (!f.regionId) m.push('생산지역')
  if (!f.typeId) m.push('종류')
  if (f.abv === null) m.push('알코올 도수')
  if (f.volumeMl === null) m.push('용량')
  if (!f.description?.trim()) m.push('상세설명')
  if (!f.tastingNote?.trim()) m.push('테이스팅 노트')
  if (!f.taste) m.push('맛 6축')
  if (f.dinePrice === null && f.retailPrice === null) m.push('가격(매장가 · 소매가 중 하나)')
  return m
}

function num(v: string): number | null {
  if (v.trim() === '') return null
  const n = Number(v.replace(/,/g, ''))
  return Number.isFinite(n) ? n : null
}

/**
 * 상품 등록 · 수정 (A-004): 9장 필드 전부.
 * 맛 6축 슬라이더(0.5 단위) + 실시간 레이더, 마스터 드롭다운 + "+ 새 항목", 양조장 → 지역 자동,
 * 필수가 비면 판매중 저장 불가(비노출로 임시 저장), slug 는 첫 저장 때 만들고 바꾸지 않는다.
 */
export function EditView() {
  const { id: idParam } = useParams()
  const id = idParam ? Number(idParam) : null
  const navigate = useNavigate()
  const qc = useQueryClient()
  const toast = useToast((s) => s.show)

  const detail = useQuery({ queryKey: ['admin', 'product', id], queryFn: () => fetchAdminProduct(id!), enabled: id !== null })
  const tags = useQuery({ queryKey: ['admin', 'tags'], queryFn: fetchTags })
  const masters = useMasters()

  const [form, setForm] = useState<ProductForm>(EMPTY)
  const [saved, setSaved] = useState<ProductForm>(EMPTY)
  const [photos, setPhotos] = useState<PhotoView[]>([])
  /** 새 상품: 저장 직후 올릴 사진 */
  const [pending, setPending] = useState<File[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [loadedId, setLoadedId] = useState<number | null>(null)

  useEffect(() => {
    if (detail.data && loadedId !== detail.data.id) {
      setForm(detail.data.form)
      setSaved(detail.data.form)
      setPhotos(detail.data.photos)
      setLoadedId(detail.data.id)
    }
  }, [detail.data, loadedId])

  const dirty = JSON.stringify(form) !== JSON.stringify(saved) || pending.length > 0
  useUnsavedGuard(dirty && !busy)

  const set = <K extends keyof ProductForm>(k: K, v: ProductForm[K]) => setForm((f) => ({ ...f, [k]: v }))
  const photoCount = photos.length + pending.length
  const missing = missingFields(form, photoCount)
  const blocked = NEEDS_COMPLETE.includes(form.status) && missing.length > 0

  const onBrewery = (bid: number | null) => {
    const b = masters.brewery.find((x) => x.id === bid)
    setForm((f) => ({ ...f, breweryId: bid, regionId: b?.regionId ?? f.regionId }))
  }

  const submit = async (asHidden = false) => {
    setError(null)
    const status: SaleStatus = asHidden ? 'HIDDEN' : form.status
    const body: ProductForm = { ...form, status, restockDate: status === 'RESTOCK_SOON' ? form.restockDate : null }
    if (!body.name.trim()) return setError('제품명을 입력하세요.')
    if (!asHidden && blocked) return setError(`필수 항목(${missing.join(', ')})이 비어 있어 ${STATUS_LABEL[form.status]}(으)로 저장할 수 없습니다. 비노출로 임시 저장하세요.`)
    setBusy(true)
    try {
      if (id === null) {
        // 사진이 있어야 판매중이 되므로: 비노출로 만들고 → 사진 올리고 → 원래 상태로 저장
        const needsTwoStep = pending.length > 0 && NEEDS_COMPLETE.includes(body.status)
        const { id: newId } = await createProduct(needsTwoStep ? { ...body, status: 'HIDDEN' } : body)
        if (pending.length) await uploadPhotos(newId, pending)
        if (needsTwoStep) await updateProduct(newId, { ...body, stock: body.stock })
        setPending([])
        setSaved(form)
        qc.invalidateQueries({ queryKey: ['admin'] })
        toast('상품을 등록했습니다.', 'light')
        navigate(`/admin/products/${newId}`, { replace: true })
      } else {
        const r = await updateProduct(id, body)
        setForm(r.form)
        setSaved(r.form)
        setPhotos(r.photos)
        qc.invalidateQueries({ queryKey: ['admin'] })
        toast(asHidden ? '비노출로 임시 저장했습니다.' : '저장했습니다.', 'light')
      }
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  if (id !== null && detail.isError) {
    return <Card><ErrorState tone="light" message={errorMessage(detail.error)} onRetry={() => detail.refetch()} /></Card>
  }
  if (id !== null && !loadedId) {
    return <div className="space-y-4"><Skeleton tone="light" className="h-10 w-60" /><Skeleton tone="light" className="h-[600px] rounded-card" /></div>
  }

  const sweetDryHigh = form.taste && form.taste[0] >= 4 && form.taste[1] >= 4
  const activeTags = (tags.data ?? []).filter((t) => t.active || form.tagIds.includes(t.id))

  return (
    <>
      <PageHeader
        title={id === null ? '상품 등록' : form.name || '상품 수정'}
        desc={id === null ? '필수(●)가 비어 있으면 비노출로 임시 저장됩니다.' : <>주소 <code className="rounded bg-cream px-1.5">/sake/{detail.data?.slug}</code> (첫 저장 때 정해지고 바뀌지 않습니다)</>}
        actions={<Link to="/admin/products" className="inline-flex h-11 items-center gap-1 px-2 text-[14px] text-gold-deep hover:underline"><Icon name="back" size={16} /> 상품 관리</Link>}
      />

      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <Section title="기본 정보">
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="제품명" required><Input value={form.name} onChange={(e) => set('name', e.target.value)} maxLength={120} /></Field>
              <Field label="일본어명" required><Input value={form.nameJa ?? ''} onChange={(e) => set('nameJa', e.target.value || null)} maxLength={120} /></Field>
              <MasterSelect label="양조장" required kind="brewery" items={masters.brewery} value={form.breweryId} onChange={onBrewery}
                extra={{ regionId: form.regionId }} onCreated={masters.refetch} hint="양조장을 고르면 지역이 자동으로 정해집니다" />
              <MasterSelect label="생산지역" required kind="region" items={masters.region} value={form.regionId} onChange={(v) => set('regionId', v)}
                onCreated={masters.refetch} />
              <MasterSelect label="종류" required kind="type" items={masters.type} value={form.typeId} onChange={(v) => set('typeId', v)} onCreated={masters.refetch} />
              <MasterSelect label="수입사" kind="importer" items={masters.importer} value={form.importerId} onChange={(v) => set('importerId', v)} onCreated={masters.refetch} />
              <MasterSelect label="사용쌀" kind="rice" items={masters.rice} value={form.riceId} onChange={(v) => set('riceId', v)} onCreated={masters.refetch} />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-5">
              <NumField label="정미율 (%)" value={form.polishingRatio} onChange={(v) => set('polishingRatio', v)} step="0.1" />
              <NumField label="알코올 도수 (%)" required value={form.abv} onChange={(v) => set('abv', v)} step="0.1" />
              <NumField label="용량 (ml)" required value={form.volumeMl} onChange={(v) => set('volumeMl', v)} />
              <NumField label="일본주도" value={form.smv} onChange={(v) => set('smv', v)} step="0.1" />
              <NumField label="산도" value={form.acidity} onChange={(v) => set('acidity', v)} step="0.1" />
            </div>
          </Section>

          <Section title="제품 사진" desc={`최대 ${MAX_PHOTOS}장, 대표 1장. 3:4 로 자동 리사이즈됩니다.`}>
            <Photos id={id} photos={photos} pending={pending} setPhotos={setPhotos} setPending={setPending} onError={setError} />
          </Section>

          <Section title="설명">
            <Field label="한 줄 문구" hint={`${form.tagline?.length ?? 0} / 40자 · 추천 결과 카드 설명에 씁니다`}>
              <Input value={form.tagline ?? ''} maxLength={40} onChange={(e) => set('tagline', e.target.value || null)} />
            </Field>
            <Field label="상세설명 (이야기)" required className="mt-4">
              <Textarea rows={5} value={form.description ?? ''} onChange={(e) => set('description', e.target.value || null)} />
            </Field>
            <Field label="테이스팅 노트" required className="mt-4">
              <Textarea rows={3} value={form.tastingNote ?? ''} onChange={(e) => set('tastingNote', e.target.value || null)} />
            </Field>
            <ChipInput label="테이스팅 키워드" values={form.tastingKeywords} onChange={(v) => set('tastingKeywords', v)} placeholder="예: 청사과, 멜론" />
            <ChipInput label="어울리는 음식" values={form.foodPairing} onChange={(v) => set('foodPairing', v)} placeholder="예: 광어 초밥" />
            <div className="mt-4">
              <p className="mb-1.5 text-[13px] font-medium text-admin-sub">추천 온도</p>
              <div className="flex flex-wrap gap-2">
                {TEMPS.map((t) => (
                  <Chip key={t} tone="light" selected={form.serveTemps.includes(t)}
                    onClick={() => set('serveTemps', form.serveTemps.includes(t) ? form.serveTemps.filter((x) => x !== t) : [...form.serveTemps, t])}>{t}</Chip>
                ))}
              </div>
            </div>
          </Section>

          <Section title="맛 6축" desc="단맛 · 드라이 · 산미 · 감칠맛 · 바디 · 향, 1~5 (0.5 단위)"
            action={form.taste
              ? <Button size="sm" variant="ghost" onClick={() => set('taste', null)}>맛점수 비우기</Button>
              : <Button size="sm" onClick={() => set('taste', [3, 3, 3, 3, 3, 3])}>맛점수 입력</Button>}>
            {form.taste ? (
              <div className="grid items-center gap-6 md:grid-cols-[1fr_260px]">
                <div className="space-y-1">
                  {TASTE_AXES.map((a, i) => (
                    <TasteSlider key={a} label={a} tone="light" step={0.5} clearable={false} value={form.taste![i]}
                      onChange={(v) => set('taste', form.taste!.map((x, j) => (j === i ? (v ?? x) : x)))} />
                  ))}
                </div>
                <div>
                  <TasteRadar taste={form.taste} tone="light" size={260} />
                  {sweetDryHigh && (
                    <p className="mt-2 rounded-xl bg-warn-bg px-3 py-2 text-[13px] text-warn">
                      단맛과 드라이가 함께 높습니다. 두 값은 보통 반대로 움직이니 한 번 더 확인하세요.
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-[14px] text-admin-sub">맛점수가 없으면 판매중으로 저장할 수 없고, 추천 · 조건 검색에서 맛 비교가 되지 않습니다.</p>
            )}
          </Section>

          <Section title="추천 태그" desc="스타일 · 페어링 · 대상 · 계절 · 한정 · 선물">
            {tags.isPending ? <Skeleton tone="light" className="h-20" /> : (
              <div className="space-y-3">
                {(Object.keys(TAG_GROUP_LABEL) as TagGroup[]).map((g) => {
                  const list = activeTags.filter((t) => t.grp === g)
                  if (!list.length) return null
                  return (
                    <div key={g} className="flex flex-wrap items-center gap-2">
                      <span className="w-14 text-[13px] text-admin-sub">{TAG_GROUP_LABEL[g]}</span>
                      {list.map((t) => (
                        <Chip key={t.id} tone="light" size="sm" selected={form.tagIds.includes(t.id)}
                          onClick={() => set('tagIds', form.tagIds.includes(t.id) ? form.tagIds.filter((x) => x !== t.id) : [...form.tagIds, t.id])}>
                          {t.name}{!t.active && ' (숨김)'}
                        </Chip>
                      ))}
                    </div>
                  )
                })}
              </div>
            )}
          </Section>
        </div>

        {/* 오른쪽: 판매 정보 + 미리보기 + 저장 */}
        <div className="space-y-4 xl:sticky xl:top-4 xl:self-start">
          <Section title="가격 · 재고 · 상태">
            <div className="grid grid-cols-2 gap-3">
              <NumField label="소매가 (원)" value={form.retailPrice} onChange={(v) => set('retailPrice', v)} />
              <NumField label="매장가 (원)" value={form.dinePrice} onChange={(v) => set('dinePrice', v)} />
            </div>
            <p className="mt-1 text-[12px] text-admin-sub">둘 중 하나 이상. 비어 있는 모드에서는 손님에게 "가격 문의"로 보입니다.</p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <NumField label="재고 (병)" required value={form.stock} onChange={(v) => set('stock', v === null ? 0 : Math.max(0, Math.round(v)))} />
              <Field label="판매상태" required>
                <Select value={form.status} onChange={(e) => set('status', e.target.value as SaleStatus)}>
                  {STATUS_ORDER.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                </Select>
              </Field>
            </div>
            {form.status === 'RESTOCK_SOON' && (
              <Field label="재입고 예정일" className="mt-3"><Input type="date" value={form.restockDate ?? ''} onChange={(e) => set('restockDate', e.target.value || null)} /></Field>
            )}
            <div className="mt-2 flex flex-col">
              <Toggle checked={form.giftBox} onChange={(v) => set('giftBox', v)} label="기프트박스 있음" />
              <Toggle checked={form.staffPick} onChange={(v) => set('staffPick', v)} label="직원 추천" />
            </div>
            {id !== null && form.stock !== saved.stock && (
              <p className="mt-2 text-[12px] text-admin-sub">재고 변경은 {Number(form.stock) > Number(saved.stock) ? '입고' : '조정'} 기록으로 남습니다. 판매 기록은 상품 관리 표에서 남기세요.</p>
            )}
          </Section>

          <Preview form={form} photo={photos.find((p) => p.main)?.url ?? photos[0]?.url ?? null}
            names={{ brewery: masters.brewery.find((b) => b.id === form.breweryId)?.name, region: masters.region.find((r) => r.id === form.regionId)?.name, type: masters.type.find((t) => t.id === form.typeId)?.name }} />

          <Card className="p-5">
            {missing.length > 0 && (
              <p className={cn('mb-3 rounded-xl px-3 py-2 text-[13px]', blocked ? 'bg-warn-bg text-warn' : 'bg-cream text-admin-sub')}>
                비어 있는 필수 항목: {missing.join(', ')}
              </p>
            )}
            {error && <p role="alert" className="mb-3 rounded-xl bg-warn-bg px-3 py-2 text-[13px] text-warn">{error}</p>}
            <div className="flex flex-col gap-2">
              <Button variant="primary" onClick={() => submit(false)} disabled={busy || blocked || !form.name.trim()}>
                {busy ? '저장 중…' : id === null ? '등록' : '저장'}
              </Button>
              {blocked && <Button onClick={() => submit(true)} disabled={busy || !form.name.trim()}>비노출로 임시 저장</Button>}
            </div>
          </Card>
        </div>
      </div>
    </>
  )
}

function Section({ title, desc, action, children }: { title: string; desc?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <Card className="p-5 md:p-6">
      <CardTitle action={action}>{title}</CardTitle>
      {desc && <p className="mt-1 text-[13px] text-admin-sub">{desc}</p>}
      <div className="mt-4">{children}</div>
    </Card>
  )
}

function NumField({ label, value, onChange, required, step }: {
  label: string; value: number | null; onChange: (v: number | null) => void; required?: boolean; step?: string
}) {
  const [text, setText] = useState(value === null ? '' : String(value))
  useEffect(() => {
    setText((t) => (num(t) === value ? t : value === null ? '' : String(value)))
  }, [value])
  return (
    <Field label={label} required={required}>
      <Input type="number" inputMode="decimal" step={step ?? '1'} value={text}
        onChange={(e) => { setText(e.target.value); onChange(num(e.target.value)) }} />
    </Field>
  )
}

function ChipInput({ label, values, onChange, placeholder }: { label: string; values: string[]; onChange: (v: string[]) => void; placeholder?: string }) {
  const [text, setText] = useState('')
  const add = () => {
    const parts = text.split(',').map((s) => s.trim()).filter(Boolean)
    if (parts.length) onChange([...new Set([...values, ...parts])])
    setText('')
  }
  return (
    <div className="mt-4">
      <p className="mb-1.5 text-[13px] font-medium text-admin-sub">{label}</p>
      <div className="flex flex-wrap items-center gap-2">
        {values.map((v) => (
          <span key={v} className="inline-flex h-9 items-center gap-1 rounded-full bg-cream pl-3 pr-1 text-[14px]">
            {v}
            <button type="button" aria-label={`${v} 빼기`} onClick={() => onChange(values.filter((x) => x !== v))}
              className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-white"><Icon name="close" size={14} /></button>
          </span>
        ))}
        <Input value={text} placeholder={placeholder} className="w-56" onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }} onBlur={add} />
      </div>
    </div>
  )
}

/** 마스터 드롭다운 + "+ 새 항목" */
function MasterSelect({ label, kind, items, value, onChange, required, hint, extra, onCreated }: {
  label: string; kind: MasterKind; items: MasterItem[]; value: number | null; onChange: (v: number | null) => void
  required?: boolean; hint?: string; extra?: { regionId: number | null }; onCreated: () => Promise<unknown>
}) {
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [province, setProvince] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const visible = items.filter((i) => i.active || i.id === value)
  const create = async () => {
    setErr(null)
    try {
      if (kind === 'brewery' && !extra?.regionId) throw new Error('새 양조장은 지역을 먼저 고른 뒤 추가하세요.')
      const { id } = await createMaster(kind, {
        name, sortOrder: 999, active: true,
        province: kind === 'region' ? province || '기타' : null,
        regionId: kind === 'brewery' ? extra?.regionId : null,
      })
      await onCreated()
      onChange(id)
      setAdding(false)
      setName('')
    } catch (e) {
      setErr(errorMessage(e))
    }
  }
  return (
    <Field label={label} required={required} hint={err ? <span className="text-warn">{err}</span> : hint}>
      {adding ? (
        <div className="flex gap-2">
          <Input autoFocus value={name} placeholder={`새 ${label} 이름`} onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); create() } }} />
          {kind === 'region' && <Input value={province} placeholder="지방 그룹" className="w-32" onChange={(e) => setProvince(e.target.value)} />}
          <Button size="md" variant="primary" onClick={create} disabled={!name.trim()}>추가</Button>
          <Button size="md" variant="ghost" onClick={() => setAdding(false)}>취소</Button>
        </div>
      ) : (
        <div className="flex gap-2">
          <Select value={value ?? ''} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}>
            <option value="">선택</option>
            {visible.map((i) => <option key={i.id} value={i.id}>{i.name}{kind === 'brewery' && i.regionName ? ` (${i.regionName})` : ''}{!i.active ? ' (숨김)' : ''}</option>)}
          </Select>
          <Button onClick={() => setAdding(true)} aria-label={`새 ${label} 추가`}><Icon name="plus" size={16} /> 새 항목</Button>
        </div>
      )}
    </Field>
  )
}

function useMasters() {
  const kinds: MasterKind[] = ['brewery', 'region', 'type', 'importer', 'rice']
  const qs = useQueries({ queries: kinds.map((k) => ({ queryKey: ['admin', 'masters', k], queryFn: () => fetchMasters(k) })) })
  return {
    brewery: qs[0].data ?? [], region: qs[1].data ?? [], type: qs[2].data ?? [], importer: qs[3].data ?? [], rice: qs[4].data ?? [],
    refetch: () => Promise.all(qs.map((q) => q.refetch())),
  }
}

function Photos({ id, photos, pending, setPhotos, setPending, onError }: {
  id: number | null; photos: PhotoView[]; pending: File[]
  setPhotos: (p: PhotoView[]) => void; setPending: (f: File[]) => void; onError: (m: string | null) => void
}) {
  const ref = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const left = MAX_PHOTOS - photos.length - pending.length
  const pendingUrls = useMemo(() => pending.map((f) => URL.createObjectURL(f)), [pending])
  useEffect(() => () => pendingUrls.forEach((u) => URL.revokeObjectURL(u)), [pendingUrls])

  const add = async (files: File[]) => {
    onError(null)
    const take = files.slice(0, Math.max(0, left))
    if (files.length > take.length) onError(`사진은 최대 ${MAX_PHOTOS}장입니다.`)
    if (!take.length) return
    if (id === null) return setPending([...pending, ...take])
    setBusy(true)
    try {
      setPhotos(await uploadPhotos(id, take))
    } catch (e) {
      onError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  const run = async (fn: () => Promise<PhotoView[]>) => {
    onError(null)
    try { setPhotos(await fn()) } catch (e) { onError(errorMessage(e)) }
  }

  return (
    <div className="flex flex-wrap gap-3">
      {photos.map((p) => (
        <div key={p.id} className={cn('relative w-28 overflow-hidden rounded-xl bg-[#F3EEE6] ring-2', p.main ? 'ring-gold-deep' : 'ring-transparent')}>
          <img src={p.url} alt="" className="aspect-[3/4] w-full object-cover" />
          {p.main && <span className="absolute left-1.5 top-1.5 rounded-full bg-primary px-2 py-0.5 text-[11px] text-white">대표</span>}
          <div className="flex">
            {!p.main && <button type="button" className="h-9 flex-1 text-[12px] text-gold-deep hover:bg-cream" onClick={() => run(() => setMainPhoto(id!, p.id))}>대표로</button>}
            <button type="button" className="h-9 flex-1 text-[12px] text-warn hover:bg-warn-bg" onClick={() => run(() => removePhoto(id!, p.id))}>지우기</button>
          </div>
        </div>
      ))}
      {pending.map((f, i) => (
        <div key={i} className="relative w-28 overflow-hidden rounded-xl bg-[#F3EEE6]">
          <img src={pendingUrls[i]} alt="" className="aspect-[3/4] w-full object-cover" />
          <span className="absolute left-1.5 top-1.5 rounded-full bg-gold px-2 py-0.5 text-[11px] text-primary">{i === 0 && !photos.length ? '대표 · ' : ''}저장 시 올림</span>
          <button type="button" className="h-9 w-full text-[12px] text-warn hover:bg-warn-bg" onClick={() => setPending(pending.filter((x) => x !== f))}>빼기</button>
        </div>
      ))}
      {left > 0 && (
        <button type="button" onClick={() => ref.current?.click()} disabled={busy}
          className="flex aspect-[3/4] w-28 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-admin-line text-[13px] text-admin-sub hover:border-gold-deep hover:text-gold-deep">
          <Icon name="image" size={24} /> {busy ? '올리는 중…' : `사진 추가 (${left})`}
        </button>
      )}
      <input ref={ref} type="file" accept="image/jpeg,image/png" multiple hidden
        onChange={(e) => { add(Array.from(e.target.files ?? [])); e.target.value = '' }} />
    </div>
  )
}

/** 고객 화면 미리보기 (어두운 카드). 관리자 화면이라 두 모드 가격을 함께 보여 준다 */
function Preview({ form, photo, names }: { form: ProductForm; photo: string | null; names: { brewery?: string; region?: string; type?: string } }) {
  const view = viewOf(form.status, form.stock ?? 0)
  const badge = view === 'SOLD_OUT' ? 'SOLD OUT' : view === 'RESTOCK_SOON' ? '재입고 예정' : null
  return (
    <Card className="p-5">
      <CardTitle action={<StatusPill status={view} />}>고객 화면 미리보기</CardTitle>
      <div className="bg-page mt-4 flex gap-4 rounded-2xl p-4 text-ink">
        <div className="relative w-24 shrink-0 overflow-hidden bg-photo">
          <img src={photo ?? bottleImage} alt="" className={cn('aspect-[3/4] w-full', photo ? 'object-cover' : 'object-contain p-2', view === 'SOLD_OUT' && 'opacity-50')} />
          {badge && <span className="absolute left-1 top-1 rounded-full bg-bg/90 px-1.5 text-[10px] text-ink">{badge}</span>}
        </div>
        <div className="min-w-0 text-[12px]">
          <p className="truncate text-ink-sub">{[names.type, names.region].filter(Boolean).join(' · ') || '종류 · 지역'}</p>
          <p className="mt-0.5 line-clamp-2 font-serif text-[16px] leading-snug">{form.name || '제품명'}</p>
          <p className="truncate text-ink-sub">{form.nameJa || '日本語名'}</p>
          <p className="truncate text-ink-sub/80">{names.brewery || '양조장'}</p>
          {form.tagline && <p className="mt-1 line-clamp-2 text-ink-sub">{form.tagline}</p>}
        </div>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-2 text-[13px]">
        <div className="rounded-xl bg-cream px-3 py-2"><dt className="text-admin-sub">매장 식사 모드</dt><dd className="font-bold">{form.dinePrice !== null ? won(form.dinePrice) : '가격 문의'}</dd></div>
        <div className="rounded-xl bg-cream px-3 py-2"><dt className="text-admin-sub">병 구매 모드</dt><dd className="font-bold">{form.retailPrice !== null ? won(form.retailPrice) : '가격 문의'}</dd></div>
      </dl>
      <p className="mt-2 text-[12px] text-admin-sub">손님 화면에는 현재 모드의 가격 하나만 보입니다.</p>
    </Card>
  )
}
