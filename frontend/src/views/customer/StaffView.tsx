import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { verifyPin } from '@/api/recommend'
import { errorMessage } from '@/api/client'
import { useModeStore } from '@/stores/modeStore'
import { Icon } from '@/components/ui/Icon'
import { PinPad } from '@/components/ui/PinPad'
import { useToast } from '@/components/ui/Toast'
import type { ModeOption } from '@/types'
import { cn } from '@/utils/cn'

/**
 * 직원 모드 (C-010): PIN 4자리 → 매장 식사 / 병 구매·테이크아웃 선택 → 적용.
 * 5회 틀리면 1분 잠금(서버). 적용하면 안내 띠 + 모든 가격 · 가격대 필터 · 하단 문구 갱신.
 */
export function StaffOverlay({ onClose, currentLabel }: { onClose: () => void; currentLabel?: string }) {
  const queryClient = useQueryClient()
  const setFromStaff = useModeStore((s) => s.setFromStaff)
  const toast = useToast((s) => s.show)
  const [pin, setPin] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [lockedFor, setLockedFor] = useState(0)
  const [busy, setBusy] = useState(false)
  const [options, setOptions] = useState<ModeOption[] | null>(null)
  const [choice, setChoice] = useState<string | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  useEffect(() => {
    if (lockedFor <= 0) return
    const t = setTimeout(() => setLockedFor((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [lockedFor])

  useEffect(() => {
    if (pin.length !== 4 || busy) return
    setBusy(true)
    verifyPin(pin)
      .then((r) => {
        if (r.ok) {
          setOptions(r.options)
          setChoice(r.options.find((o) => o.label === currentLabel)?.token ?? null)
          setError(null)
        } else if (r.locked) {
          setLockedFor(r.remainingSeconds)
          setError('PIN 을 5회 잘못 입력해 잠겼습니다.')
        } else {
          setError(`PIN 이 맞지 않습니다. (남은 시도 ${r.attemptsLeft}회)`)
        }
      })
      .catch((e) => setError(errorMessage(e)))
      .finally(() => {
        setBusy(false)
        setPin('')
      })
  }, [pin, busy, currentLabel])

  const apply = () => {
    const opt = options?.find((o) => o.token === choice)
    if (!opt) return
    setFromStaff(opt.token)
    queryClient.invalidateQueries()
    toast(`가격 표시를 ‘${opt.label}’ 기준으로 바꿨습니다`)
    onClose()
  }

  return (
    <div className="bg-page fixed inset-0 z-[60] flex flex-col animate-fade-in" role="dialog" aria-modal="true" aria-label="직원 모드">
      <div className="flex h-[76px] items-center justify-between px-8">
        <span className="inline-flex items-center gap-2 text-[15px] text-gold"><Icon name="lock" size={18} /> 직원 모드</span>
        <button type="button" onClick={onClose} aria-label="닫기" className="flex h-12 w-12 items-center justify-center text-ink-sub hover:text-gold">
          <Icon name="close" size={26} />
        </button>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center px-6 pb-16">
        {!options ? (
          <>
            <h2 className="font-serif text-[28px] text-ink">PIN 4자리를 입력하세요</h2>
            <p className={cn('mb-10 mt-3 h-6 text-[15px]', error ? 'text-gold' : 'text-ink-sub')}>
              {lockedFor > 0 ? `${error} ${lockedFor}초 뒤 다시 시도하세요.` : error ?? (import.meta.env.VITE_DEMO === '1' ? '직원만 사용할 수 있습니다. (시연 PIN 1234)' : '직원만 사용할 수 있습니다.')}
            </p>
            <PinPad value={pin} onChange={setPin} disabled={busy || lockedFor > 0} />
          </>
        ) : (
          <div className="w-full max-w-[720px] animate-rise">
            <h2 className="text-center font-serif text-[28px] text-ink">이 기기의 가격 표시</h2>
            <p className="mt-3 text-center text-[15px] text-ink-sub">고른 기준의 가격만 손님 화면에 보입니다.</p>
            <div className="mt-10 grid grid-cols-2 gap-4">
              {options.map((o) => (
                <button key={o.token} type="button" onClick={() => setChoice(o.token)} aria-pressed={choice === o.token}
                  className={cn('flex min-h-40 flex-col justify-between rounded-3xl border p-7 text-left transition-colors',
                    choice === o.token ? 'border-gold bg-gold/12' : 'border-line-strong hover:border-gold/70')}>
                  <span className={cn('flex h-7 w-7 items-center justify-center rounded-full border', choice === o.token ? 'border-gold bg-gold text-bg' : 'border-line-strong')}>
                    {choice === o.token && <Icon name="check" size={16} strokeWidth={2.2} />}
                  </span>
                  <span>
                    <span className="block font-serif text-[24px] text-ink">{o.label}</span>
                    <span className="mt-1 block text-[14px] text-ink-sub">{o.description}</span>
                  </span>
                </button>
              ))}
            </div>
            <div className="mt-10 flex justify-center gap-3">
              <button type="button" onClick={onClose} className="h-14 rounded-full border border-line-strong px-8 text-[16px] text-ink-sub">취소</button>
              <button type="button" onClick={apply} disabled={!choice} className="h-14 min-w-48 rounded-full bg-gold px-8 text-[16px] font-medium text-bg disabled:opacity-40">적용</button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
