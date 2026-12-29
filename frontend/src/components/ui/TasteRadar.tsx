import { TASTE_AXES } from '@/types'
import { cn } from '@/utils/cn'
import { score } from '@/utils/format'

/** 맛 6축 레이더 (단맛 · 드라이 · 산미 · 감칠맛 · 바디 · 향) */
export function TasteRadar({ taste, size = 260, tone = 'dark', className }: {
  taste: number[] | null; size?: number; tone?: 'dark' | 'light'; className?: string
}) {
  const c = size / 2
  const r = size / 2 - 34
  const pt = (i: number, v: number) => {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 6
    const d = (v / 5) * r
    return [c + Math.cos(a) * d, c + Math.sin(a) * d]
  }
  const ring = (v: number) => TASTE_AXES.map((_, i) => pt(i, v).join(',')).join(' ')
  const dark = tone === 'dark'
  const line = dark ? '#4A3D22' : '#E6DCCB'
  const fill = dark ? 'rgb(201 179 138 / 0.28)' : 'rgb(107 83 48 / 0.18)'
  const stroke = dark ? '#C9B38A' : '#6B5330'
  return (
    <svg viewBox={`0 0 ${size} ${size}`} width="100%" className={cn('max-w-full', className)} style={{ maxWidth: size }}
      role="img" aria-label={taste ? TASTE_AXES.map((a, i) => `${a} ${score(taste[i])}`).join(', ') : '맛 점수 없음'}>
      {[1, 2, 3, 4, 5].map((v) => (
        <polygon key={v} points={ring(v)} fill="none" stroke={line} strokeWidth={v === 5 ? 1.2 : 0.8} />
      ))}
      {TASTE_AXES.map((_, i) => {
        const [x, y] = pt(i, 5)
        return <line key={i} x1={c} y1={c} x2={x} y2={y} stroke={line} strokeWidth={0.8} />
      })}
      {taste && (
        <>
          <polygon points={taste.map((v, i) => pt(i, v).join(',')).join(' ')} fill={fill} stroke={stroke} strokeWidth={1.8}
            style={{ transition: 'all 200ms' }} />
          {taste.map((v, i) => {
            const [x, y] = pt(i, v)
            return <circle key={i} cx={x} cy={y} r={3.2} fill={stroke} />
          })}
        </>
      )}
      {TASTE_AXES.map((a, i) => {
        const [x, y] = pt(i, 6.15)
        return (
          <text key={a} x={x} y={y} textAnchor="middle" dominantBaseline="middle" fontSize={13}
            fill={dark ? '#ECECEC' : '#231B07'} fontFamily="var(--font-sans)">
            {a}
          </text>
        )
      })}
    </svg>
  )
}

/** 맛 막대 (레이더 ↔ 막대 전환) */
export function TasteBars({ taste, tone = 'dark' }: { taste: number[]; tone?: 'dark' | 'light' }) {
  const dark = tone === 'dark'
  return (
    <ul className="space-y-3.5">
      {TASTE_AXES.map((a, i) => (
        <li key={a} className="flex items-center gap-4">
          <span className={cn('w-14 text-[14px]', dark ? 'text-ink' : 'text-primary')}>{a}</span>
          <div className={cn('relative h-2 flex-1 rounded-full', dark ? 'bg-line' : 'bg-admin-line')}>
            <div className={cn('absolute inset-y-0 left-0 rounded-full', dark ? 'bg-gold' : 'bg-gold-deep')}
              style={{ width: `${(taste[i] / 5) * 100}%` }} />
          </div>
          <span className={cn('w-8 text-right text-[13px]', dark ? 'text-ink-sub' : 'text-admin-sub')}>{score(taste[i])}</span>
        </li>
      ))}
    </ul>
  )
}
