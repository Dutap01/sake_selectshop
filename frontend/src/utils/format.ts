/** 원 단위 가격: 68000 → "68,000원" */
export function won(n: number | null | undefined): string {
  if (n === null || n === undefined) return '-'
  return n.toLocaleString('ko-KR') + '원'
}

export function num(n: number | null | undefined): string {
  if (n === null || n === undefined) return '-'
  return n.toLocaleString('ko-KR')
}

/** 대시보드용 짧은 금액: 15923000 → "1,592만 원" */
export function wonShort(n: number): string {
  if (Math.abs(n) >= 100_000_000) return (n / 100_000_000).toFixed(1).replace(/\.0$/, '') + '억 원'
  if (Math.abs(n) >= 10_000) return Math.round(n / 10_000).toLocaleString('ko-KR') + '만 원'
  return won(n)
}

/** 증감률 (이전 값이 0 이면 null) */
export function changeRate(now: number, prev: number): number | null {
  if (!prev) return null
  return Math.round(((now - prev) / prev) * 1000) / 10
}

/** "2026-12-05" → "12/5" */
export function monthDay(iso: string | null | undefined): string {
  if (!iso) return ''
  const [, m, d] = iso.split('-')
  return `${Number(m)}/${Number(d)}`
}

/** ISO 시각 → "2026-11-26 14:05" */
export function dateTime(iso: string): string {
  const d = new Date(iso)
  const p = (x: number) => String(x).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

/** 맛 점수 표시: 4 → "4", 3.5 → "3.5" */
export function score(v: number): string {
  return Number.isInteger(v) ? String(v) : v.toFixed(1)
}
