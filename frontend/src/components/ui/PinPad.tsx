import { cn } from '@/utils/cn'
import { Icon } from './Icon'

/** PIN 4자리 키패드: 골드 테두리 원형 키, 입력 수만큼 점이 골드로 */
export function PinPad({ value, onChange, disabled, length = 4 }: {
  value: string; onChange: (v: string) => void; disabled?: boolean; length?: number
}) {
  const press = (d: string) => {
    if (disabled || value.length >= length) return
    onChange(value + d)
  }
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9']
  const key = 'flex h-[72px] w-[72px] items-center justify-center rounded-full border border-gold/70 font-serif text-[26px] text-ink transition-colors active:bg-gold active:text-bg hover:bg-hover disabled:opacity-30'
  return (
    <div className="flex flex-col items-center">
      <div className="mb-8 flex gap-4" aria-label={`${value.length}자리 입력됨`}>
        {Array.from({ length }, (_, i) => (
          <span key={i} className={cn('h-3.5 w-3.5 rounded-full border transition-colors',
            i < value.length ? 'border-gold bg-gold' : 'border-line-strong')} />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-x-6 gap-y-4">
        {keys.map((k) => (
          <button key={k} type="button" className={key} disabled={disabled} onClick={() => press(k)}>{k}</button>
        ))}
        <span />
        <button type="button" className={key} disabled={disabled} onClick={() => press('0')}>0</button>
        <button type="button" aria-label="지우기" disabled={disabled || !value}
          className="flex h-[72px] w-[72px] items-center justify-center rounded-full text-ink-sub hover:text-gold disabled:opacity-30"
          onClick={() => onChange(value.slice(0, -1))}>
          <Icon name="back" size={26} />
        </button>
      </div>
    </div>
  )
}
