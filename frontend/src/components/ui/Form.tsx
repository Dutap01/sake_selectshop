import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { cn } from '@/utils/cn'

/** 관리자 입력 요소 (iPad 대응: 높이 44px) */
export const inputCls =
  'h-11 w-full rounded-xl border border-admin-line bg-white px-3 text-[15px] text-primary outline-none transition-colors placeholder:text-admin-sub/60 focus:border-gold-deep disabled:bg-cream'

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...rest }, ref) {
  return <input ref={ref} className={cn(inputCls, className)} {...rest} />
})

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(inputCls, 'pr-8', className)} {...rest}>{children}</select>
}

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(inputCls, 'h-auto min-h-28 py-2.5 leading-relaxed', className)} {...rest} />
}

export function Field({ label, required, hint, children, className }: {
  label: string; required?: boolean; hint?: ReactNode; children: ReactNode; className?: string
}) {
  return (
    <label className={cn('block', className)}>
      <span className="mb-1.5 flex items-center gap-1 text-[13px] font-medium text-admin-sub">
        {label}
        {required && <span className="text-warn">●</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-[12px] text-admin-sub">{hint}</span>}
    </label>
  )
}

type BtnVariant = 'primary' | 'outline' | 'ghost' | 'danger' | 'gold'

export function Button({ variant = 'outline', size = 'md', className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: BtnVariant; size?: 'sm' | 'md'
}) {
  return (
    <button
      type="button"
      className={cn(
        'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40',
        size === 'md' ? 'h-11 px-5 text-[15px]' : 'h-9 px-3.5 text-[13px]',
        variant === 'primary' && 'bg-primary text-white hover:bg-[#3a2d10]',
        variant === 'gold' && 'bg-gold text-primary hover:bg-[#d6c29c]',
        variant === 'outline' && 'border border-admin-line bg-white text-primary hover:border-gold-deep/60',
        variant === 'ghost' && 'text-gold-deep hover:bg-cream',
        variant === 'danger' && 'border border-warn/40 bg-white text-warn hover:bg-warn-bg',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      className="inline-flex h-11 items-center gap-2.5 text-[15px] text-primary">
      <span className={cn('relative h-7 w-12 rounded-full transition-colors', checked ? 'bg-primary' : 'bg-admin-line')}>
        <span className={cn('absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-[left]', checked ? 'left-6' : 'left-1')} />
      </span>
      {label}
    </button>
  )
}

/** 일간 / 주간 / 월간 같은 구간 선택 */
export function Segmented<T extends string>({ value, options, onChange }: {
  value: T; options: { key: T; label: string }[]; onChange: (v: T) => void
}) {
  return (
    <div className="inline-flex rounded-full bg-white/70 p-1 shadow-card">
      {options.map((o) => (
        <button key={o.key} type="button" onClick={() => onChange(o.key)} aria-pressed={value === o.key}
          className={cn('h-9 min-w-16 rounded-full px-4 text-[14px] transition-colors',
            value === o.key ? 'bg-primary text-white' : 'text-admin-sub hover:text-primary')}>
          {o.label}
        </button>
      ))}
    </div>
  )
}
