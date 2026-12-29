import { cn } from '@/utils/cn'
import { score } from '@/utils/format'

interface Props {
  label: string
  value: number | null
  onChange: (v: number | null) => void
  /** 1 = 고객 조건 검색(점 5개), 0.5 = 관리자 맛점수(1~5, 0.5 단위) */
  step?: 1 | 0.5
  /** 고객: 결과가 0개가 되는 단계는 잠근다 (index 0 = 1단계) */
  locked?: boolean[]
  /** 같은 점을 다시 누르면 해제 (고객 화면) */
  clearable?: boolean
  tone?: 'dark' | 'light'
  ends?: [string, string]
}

/** 선 위 점을 눌러 단계를 고르는 슬라이더. 골드 동그라미가 선택값으로 이동 */
export function TasteSlider({ label, value, onChange, step = 1, locked, clearable = true, tone = 'dark', ends }: Props) {
  const stops: number[] = []
  for (let v = 1; v <= 5; v += step) stops.push(v)
  const pos = (v: number) => ((v - 1) / 4) * 100
  const dark = tone === 'dark'
  return (
    <div className="flex items-center gap-4">
      <div className={cn('w-14 shrink-0 text-[15px]', dark ? 'text-ink' : 'text-primary font-medium')}>{label}</div>
      <div className="relative h-11 flex-1">
        <div className={cn('absolute inset-x-[10px] top-1/2 h-px -translate-y-1/2', dark ? 'bg-line-strong' : 'bg-admin-line')} />
        {value !== null && (
          <div className={cn('absolute left-[10px] top-1/2 h-[2px] -translate-y-1/2 transition-[width] duration-200', dark ? 'bg-gold/60' : 'bg-gold-deep/50')}
            style={{ width: `calc((100% - 20px) * ${pos(value) / 100})` }} />
        )}
        {stops.map((v, i) => {
          const isLocked = step === 1 && locked?.[i]
          const selected = value === v
          const major = Number.isInteger(v)
          return (
            <button
              key={v}
              type="button"
              disabled={isLocked && !selected}
              aria-label={`${label} ${score(v)}단계${isLocked ? ' (결과 없음)' : ''}`}
              aria-pressed={selected}
              onClick={() => onChange(selected && clearable ? null : v)}
              className="group absolute top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center disabled:cursor-not-allowed"
              style={{ left: `calc(10px + (100% - 20px) * ${pos(v) / 100})` }}
            >
              <span
                className={cn(
                  'block rounded-full transition-all duration-200',
                  selected
                    ? cn('h-[22px] w-[22px] shadow-[0_0_0_4px_rgb(201_179_138/0.18)]', dark ? 'bg-gold' : 'bg-primary')
                    : major
                      ? cn('h-2.5 w-2.5', dark ? 'bg-line-strong group-hover:bg-gold/70' : 'bg-admin-line group-hover:bg-gold-deep/60')
                      : cn('h-1.5 w-1.5', dark ? 'bg-line-strong' : 'bg-admin-line'),
                  isLocked && !selected && 'opacity-25',
                )}
              />
            </button>
          )
        })}
      </div>
      <div className={cn('w-16 shrink-0 text-right text-[13px]', dark ? 'text-ink-sub' : 'text-admin-sub')}>
        {value !== null ? `${score(value)}단계` : ends ? '' : '-'}
      </div>
    </div>
  )
}
