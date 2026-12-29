import { useEffect, useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { changePassword, changePin, fetchSettings, saveSettings } from '@/api/admin'
import { errorMessage } from '@/api/client'
import { PageHeader } from '@/components/layout/AdminShell'
import { Card, CardTitle } from '@/components/ui/Card'
import { Button, Field, Input, Segmented, Textarea, Toggle } from '@/components/ui/Form'
import { ErrorState, Skeleton } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { cn } from '@/utils/cn'
import { useUnsavedGuard } from '@/utils/useUnsavedGuard'

const PHOTO_BGS = [
  { v: '#F3EEE6', label: '아이보리 (기본)' },
  { v: '#FFFFFF', label: '흰색' },
  { v: '#D9C7AE', label: '베이지' },
  { v: '#8A6A4A', label: '갈색' },
]

/**
 * 환경설정 (A-013). 기획서 11장 "미결정 사항"의 기본값이 모두 여기서 바뀐다.
 * 관리자 비밀번호 변경은 맨 아래.
 */
export function SettingsView() {
  const qc = useQueryClient()
  const toast = useToast((s) => s.show)
  const q = useQuery({ queryKey: ['admin', 'settings'], queryFn: fetchSettings })
  const [v, setV] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  useEffect(() => { if (q.data) setV(q.data) }, [q.data])
  const dirty = !!q.data && JSON.stringify(v) !== JSON.stringify(q.data)
  useUnsavedGuard(dirty)

  const save = useMutation({
    mutationFn: () => saveSettings(Object.fromEntries(Object.entries(v).filter(([k, val]) => q.data?.[k] !== val))),
    onSuccess: (data) => {
      qc.setQueryData(['admin', 'settings'], data)
      qc.invalidateQueries({ queryKey: ['boot'] })
      setError(null)
      toast('설정을 저장했습니다.', 'light')
    },
    onError: (e) => setError(errorMessage(e)),
  })

  const set = (k: string) => (val: string) => setV((s) => ({ ...s, [k]: val }))

  if (q.isError) return <Card><ErrorState tone="light" message={errorMessage(q.error)} onRetry={() => q.refetch()} /></Card>
  if (!q.data || !v['mode.kiosk_default']) return <Skeleton tone="light" className="h-[600px] rounded-card" />

  const modeOptions = [{ key: 'DINE', label: '매장 식사 (매장가)' }, { key: 'RETAIL', label: '병 구매 · 테이크아웃 (소매가)' }]

  return (
    <>
      <PageHeader title="환경설정" desc="바꾼 값은 저장하면 바로 고객 화면에 반영됩니다." />
      <div className="grid max-w-[980px] gap-4">
        <Section title="가격 모드">
          <Row label="매장 iPad 기본 모드" desc="직원 모드에서 따로 정하지 않은 iPad 에 적용">
            <Segmented value={v['mode.kiosk_default']} onChange={set('mode.kiosk_default')} options={modeOptions} />
          </Row>
          <Row label="휴대폰 기본 모드" desc="QR 코드 없이 들어오거나 재발급으로 폐기된 QR 일 때 (권장: 소매가)">
            <Segmented value={v['mode.phone_default']} onChange={set('mode.phone_default')} options={modeOptions} />
          </Row>
          <Row label="선물 추천 가격" desc="선물용 사케 찾기에서 쓸 가격">
            <Segmented value={v['mode.gift_price']} onChange={set('mode.gift_price')}
              options={[{ key: 'CURRENT', label: '현재 모드 가격' }, { key: 'RETAIL', label: '항상 소매가' }]} />
          </Row>
          <Row label="테이블용 QR" desc="끄면 QR 출력에서 테이블용(매장가)을 만들 수 없습니다">
            <Toggle checked={v['qr.table_enabled'] === 'true'} onChange={(b) => set('qr.table_enabled')(String(b))} label={v['qr.table_enabled'] === 'true' ? '사용' : '사용 안 함'} />
          </Row>
        </Section>

        <Section title="고객 화면 표시">
          <Row label="SOLD OUT 상품" desc="목록 · 검색에서">
            <Segmented value={v['display.soldout']} onChange={set('display.soldout')}
              options={[{ key: 'DIM', label: '흐리게 · 맨 뒤' }, { key: 'HIDE', label: '숨김' }]} />
          </Row>
          <Row label="일본주도 · 산도" desc="상품 상세에서">
            <Segmented value={v['display.smv']} onChange={set('display.smv')}
              options={[{ key: 'COLLAPSE', label: 'ⓘ 접기' }, { key: 'SHOW', label: '펼쳐 보이기' }, { key: 'HIDE', label: '숨김' }]} />
          </Row>
          <Row label="사진 칸 배경색">
            <div className="flex flex-wrap gap-2">
              {PHOTO_BGS.map((c) => (
                <button key={c.v} type="button" onClick={() => set('display.photo_bg')(c.v)} aria-pressed={v['display.photo_bg'] === c.v}
                  className={cn('flex h-11 items-center gap-2 rounded-full border px-3 text-[14px]',
                    v['display.photo_bg'] === c.v ? 'border-primary ring-1 ring-primary' : 'border-admin-line bg-white')}>
                  <span className="h-6 w-6 rounded-full border border-admin-line" style={{ background: c.v }} /> {c.label}
                </button>
              ))}
            </div>
          </Row>
          <Row label="매장명"><Input value={v['store.name']} maxLength={40} onChange={(e) => set('store.name')(e.target.value)} className="max-w-sm" /></Row>
          <Row label="홈 첫 화면 문구" desc="영문 라벨 · 제목(줄바꿈 가능) · 설명">
            <div className="grid gap-2">
              <Input value={v['home.label']} maxLength={40} onChange={(e) => set('home.label')(e.target.value)} placeholder="SAKE SELECTION" />
              <Textarea rows={2} className="min-h-0" value={v['home.title']} maxLength={80} onChange={(e) => set('home.title')(e.target.value)} />
              <Input value={v['home.subtitle']} maxLength={120} onChange={(e) => set('home.subtitle')(e.target.value)} />
            </div>
          </Row>
        </Section>

        <Section title="재고 · 매장 iPad">
          <Row label="재고 경고 기준" desc="이 병 수 이하이면 대시보드 · 상품 관리에서 '재고 부족'">
            <div className="flex items-center gap-2">
              <Input type="number" min={0} max={999} value={v['stock.low_threshold']} onChange={(e) => set('stock.low_threshold')(e.target.value)} className="w-24" /> 병
            </div>
          </Row>
          <Row label="iPad 자동 초기화" desc="손님이 아무것도 누르지 않으면 홈으로 돌아갑니다 (30~600초)">
            <div className="flex flex-wrap items-center gap-3">
              <Toggle checked={v['kiosk.idle_reset'] === 'true'} onChange={(b) => set('kiosk.idle_reset')(String(b))} label={v['kiosk.idle_reset'] === 'true' ? '사용' : '사용 안 함'} />
              <Input type="number" min={30} max={600} value={v['kiosk.idle_seconds']} disabled={v['kiosk.idle_reset'] !== 'true'}
                onChange={(e) => set('kiosk.idle_seconds')(e.target.value)} className="w-24" /> 초
            </div>
          </Row>
        </Section>

        {error && <p role="alert" className="rounded-xl bg-warn-bg px-4 py-3 text-[14px] text-warn">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button disabled={!dirty} onClick={() => setV(q.data!)}>되돌리기</Button>
          <Button variant="primary" disabled={!dirty || save.isPending} onClick={() => save.mutate()}>{save.isPending ? '저장 중…' : '설정 저장'}</Button>
        </div>

        <PinCard />
        <PasswordCard />
      </div>
    </>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="p-6">
      <CardTitle>{title}</CardTitle>
      <div className="mt-2 divide-y divide-admin-line">{children}</div>
    </Card>
  )
}

function Row({ label, desc, children }: { label: string; desc?: string; children: ReactNode }) {
  return (
    <div className="grid gap-3 py-4 md:grid-cols-[240px_1fr] md:items-center">
      <div>
        <p className="text-[15px] font-medium">{label}</p>
        {desc && <p className="mt-0.5 text-[12px] text-admin-sub">{desc}</p>}
      </div>
      <div>{children}</div>
    </div>
  )
}

function PinCard() {
  const toast = useToast((s) => s.show)
  const [pin, setPin] = useState('')
  const [error, setError] = useState<string | null>(null)
  const m = useMutation({
    mutationFn: () => changePin(pin),
    onSuccess: (r) => { setPin(''); setError(null); toast(r.message, 'light') },
    onError: (e) => setError(errorMessage(e)),
  })
  return (
    <Section title="직원 PIN">
      <Row label="새 PIN (숫자 4자리)" desc="고객 화면 하단 '직원 모드'에서 씁니다. 5회 틀리면 1분 잠금">
        <div className="flex flex-wrap items-center gap-2">
          <Input type="password" inputMode="numeric" autoComplete="off" maxLength={4} value={pin} className="w-32 tracking-[0.4em]"
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))} />
          <Button variant="primary" disabled={pin.length !== 4 || m.isPending} onClick={() => m.mutate()}>PIN 바꾸기</Button>
          {error && <span className="text-[13px] text-warn">{error}</span>}
        </div>
      </Row>
    </Section>
  )
}

function PasswordCard() {
  const toast = useToast((s) => s.show)
  const [cur, setCur] = useState('')
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [error, setError] = useState<string | null>(null)
  const m = useMutation({
    mutationFn: () => {
      if (pw !== pw2) return Promise.reject(new Error('새 비밀번호 두 개가 다릅니다.'))
      return changePassword(cur, pw)
    },
    onSuccess: (r) => { setCur(''); setPw(''); setPw2(''); setError(null); toast(r.message, 'light') },
    onError: (e) => setError(errorMessage(e)),
  })
  return (
    <Section title="관리자 비밀번호 변경">
      <div className="grid gap-3 py-4 md:grid-cols-3">
        <Field label="현재 비밀번호"><Input type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} /></Field>
        <Field label="새 비밀번호 (8자 이상)"><Input type="password" autoComplete="new-password" minLength={8} value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
        <Field label="새 비밀번호 확인"><Input type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} /></Field>
      </div>
      <div className="flex items-center justify-end gap-3 pb-2">
        {error && <span role="alert" className="text-[13px] text-warn">{error}</span>}
        <Button variant="primary" disabled={!cur || pw.length < 8 || m.isPending} onClick={() => m.mutate()}>비밀번호 바꾸기</Button>
      </div>
    </Section>
  )
}
