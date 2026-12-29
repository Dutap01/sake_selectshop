import { useState } from 'react'
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Bucket } from '@/types'
import { cn } from '@/utils/cn'
import { won, wonShort } from '@/utils/format'

/**
 * 관리자 차트 공통 (recharts).
 * 막대는 빗금 패턴(repeating-linear-gradient 135deg 와 같은 모양의 SVG pattern), 색은 #231B07 · #8A6A2E · #C9B38A 만.
 */
export const CHART_COLORS = { dark: '#231B07', bronze: '#8A6A2E', gold: '#C9B38A' } as const

function HatchDefs() {
  const pattern = (id: string, base: string, stripe: string) => (
    <pattern id={id} width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="9" height="9" fill={base} />
      <rect x="6" width="3" height="9" fill={stripe} />
    </pattern>
  )
  return (
    <defs>
      {pattern('hatch-dark', CHART_COLORS.dark, '#3a2e14')}
      {pattern('hatch-bronze', CHART_COLORS.bronze, '#a2834a')}
      {pattern('hatch-gold', CHART_COLORS.gold, '#d8c6a3')}
    </defs>
  )
}

/** 매출 추이 막대: 최고 칸 진갈색, 누르면 그 칸 매출 표시 */
export function TrendChart({ data, height = 220 }: { data: Bucket[]; height?: number }) {
  const [picked, setPicked] = useState<number | null>(null)
  const max = Math.max(0, ...data.map((d) => d.revenue))
  const shown = picked !== null ? data[picked] : null
  return (
    <div>
      <div className="flex h-7 items-center text-[13px] text-admin-sub">
        {shown ? (
          <span>
            <b className="text-primary">{shown.label}</b> 매출 <b className="text-primary">{won(shown.revenue)}</b> · {shown.qty}병
          </span>
        ) : (
          <span>막대를 누르면 그 칸의 매출이 보입니다.</span>
        )}
      </div>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
            <HatchDefs />
            <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: '#E6DCCB' }} tick={{ fill: '#7A6E5C', fontSize: 11 }} interval={0}
              // 시간대(12칸)는 칸이 좁아 "시"를 빼고 숫자만
              tickFormatter={(v: string) => (data.length > 8 ? v.replace('시', '') : v)} />
            <YAxis hide domain={[0, (m: number) => Math.max(m, 1)]} />
            <Tooltip cursor={{ fill: 'rgb(201 179 138 / 0.12)' }} content={() => null} />
            <Bar dataKey="revenue" radius={[6, 6, 0, 0]} maxBarSize={34}
              onClick={(_, i) => setPicked((p) => (p === i ? null : i))} className="cursor-pointer">
              {data.map((d, i) => (
                <Cell key={d.label}
                  fill={d.revenue > 0 && d.revenue === max ? 'url(#hatch-dark)' : 'url(#hatch-gold)'}
                  stroke={picked === i ? CHART_COLORS.dark : 'none'} strokeWidth={picked === i ? 1.5 : 0} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

/** 가로 막대 (판매 순위표 · 종류별 비중). 상위 3개 진갈색 */
export function HatchBar({ ratio, tone = 'gold', className }: { ratio: number; tone?: 'dark' | 'bronze' | 'gold'; className?: string }) {
  return (
    <div className={cn('h-3 w-full overflow-hidden rounded-full bg-admin-line/50', className)}>
      <div className={cn('h-full rounded-full', tone === 'dark' ? 'hatch-dark' : tone === 'bronze' ? 'hatch-bronze' : 'hatch-gold')}
        style={{ width: `${Math.max(0, Math.min(1, ratio)) * 100}%` }} />
    </div>
  )
}

/** 숫자 카드 (작게). strong = 진갈색 강조 (매출) */
export function StatCard({ label, value, sub, strong, warn, onClick }: {
  label: string; value: string; sub?: React.ReactNode; strong?: boolean; warn?: boolean; onClick?: () => void
}) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag type={onClick ? 'button' : undefined} onClick={onClick}
      className={cn('rounded-card p-5 text-left shadow-card transition-transform',
        strong ? 'bg-primary text-white' : 'bg-white/82 text-primary',
        onClick && 'hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-gold-deep')}>
      <p className={cn('text-[13px]', strong ? 'text-gold' : 'text-admin-sub')}>{label}</p>
      <p className={cn('mt-2 text-[26px] font-bold tracking-tight', warn && 'text-warn')}>{value}</p>
      {sub && <div className={cn('mt-1 text-[12px]', strong ? 'text-white/70' : 'text-admin-sub')}>{sub}</div>}
    </Tag>
  )
}

/** 증감 표시: ▲ 12.5% / ▼ 3% / - */
export function Delta({ now, prev, label, fmt = wonShort }: { now: number; prev: number; label: string; fmt?: (n: number) => string }) {
  if (!prev) return <span>{label} -</span>
  const r = Math.round(((now - prev) / prev) * 1000) / 10
  return (
    <span>
      {label} {r >= 0 ? '▲' : '▼'} {Math.abs(r)}% <span className="opacity-70">({fmt(prev)})</span>
    </span>
  )
}
