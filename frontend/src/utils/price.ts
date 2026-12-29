import type { Option } from '@/types'

/** 가격 대역 (recommend.json priceBands 와 같은 값) */
export const PRICE_BANDS: { key: string; label: string; min: number; max: number | null }[] = [
  { key: 'p1', label: '3만 원 미만', min: 0, max: 29_999 },
  { key: 'p2', label: '3~5만 원', min: 30_000, max: 49_999 },
  { key: 'p3', label: '5~10만 원', min: 50_000, max: 99_999 },
  { key: 'p4', label: '10만 원 이상', min: 100_000, max: null },
]

/** 손님 화면 가격 문구: 현재 모드 가격이 없으면 "가격 문의" */
export function priceText(price: number | null | undefined): string {
  if (price === null || price === undefined) return '가격 문의'
  return price.toLocaleString('ko-KR') + '원'
}

/** 1,000원 단위 반올림 */
export function round1000(n: number): number {
  return Math.round(n / 1000) * 1000
}

/** 매장가 = 소매가 × 배율 (1,000원 반올림). 소매가가 없으면 null */
export function dineFromRetail(retail: number | null, ratio: number): number | null {
  if (retail === null || !Number.isFinite(ratio) || ratio <= 0) return null
  return round1000(retail * ratio)
}

export function bandOf(price: number | null, bands = PRICE_BANDS): string | null {
  if (price === null) return null
  return bands.find((b) => price >= b.min && (b.max === null || price <= b.max))?.key ?? null
}

export function labelOf(options: Option[] | undefined, key: string): string {
  return options?.find((o) => o.key === key)?.label ?? key
}
