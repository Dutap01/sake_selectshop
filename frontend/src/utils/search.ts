import { TASTE_AXES } from '@/types'

/** 목록 · 분류 탭 · 조건 검색 상태 (URL ?tab=&f=&q=&taste=1:4,5:4&region=&type=&brewery=&price=&limit=) */
export interface SearchState {
  tab: Tab
  f: string
  q: string
  /** 축 번호(1~6) → 단계(1~5) */
  taste: Record<number, number>
  region: string[]
  type: string[]
  brewery: string[]
  price: string[]
  limit: string[]
}

export type Tab = 'all' | 'region' | 'brewery' | 'type' | 'limit'

export const TABS: { key: Tab; label: string }[] = [
  { key: 'all', label: '전체 사케' },
  { key: 'region', label: '지역' },
  { key: 'brewery', label: '양조장' },
  { key: 'type', label: '종류' },
  { key: 'limit', label: '계절·한정' },
]

export const FACET_KEYS = ['price', 'region', 'type', 'brewery', 'limit'] as const
export type FacetKey = (typeof FACET_KEYS)[number]

export const FACET_LABELS: Record<FacetKey, string> = {
  price: '가격대',
  region: '지역',
  type: '종류',
  brewery: '양조장',
  limit: '계절·한정',
}

export function emptySearch(tab: Tab = 'all'): SearchState {
  return { tab, f: '', q: '', taste: {}, region: [], type: [], brewery: [], price: [], limit: [] }
}

const list = (v: string | null) => (v ? v.split(',').filter(Boolean) : [])

export function parseTaste(v: string | null): Record<number, number> {
  const out: Record<number, number> = {}
  for (const part of list(v)) {
    const [a, l] = part.split(':').map(Number)
    if (a >= 1 && a <= 6 && l >= 1 && l <= 5) out[a] = l
  }
  return out
}

export function tasteParam(t: Record<number, number>): string {
  return Object.entries(t)
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([a, l]) => `${a}:${l}`)
    .join(',')
}

export function parseSearch(p: URLSearchParams): SearchState {
  const tab = (TABS.some((t) => t.key === p.get('tab')) ? p.get('tab') : 'all') as Tab
  return {
    tab,
    f: p.get('f') ?? '',
    q: p.get('q') ?? '',
    taste: parseTaste(p.get('taste')),
    region: list(p.get('region')),
    type: list(p.get('type')),
    brewery: list(p.get('brewery')),
    price: list(p.get('price')),
    limit: list(p.get('limit')),
  }
}

/** 화면 주소에 쓸 파라미터 (빈 값 제외) */
export function toSearchParams(s: SearchState): URLSearchParams {
  const p = new URLSearchParams()
  const api = toApiParams(s)
  for (const [k, v] of Object.entries(api)) if (v) p.set(k, v)
  if (p.get('tab') === 'all') p.delete('tab')
  return p
}

export function toApiParams(s: SearchState): Record<string, string> {
  return {
    tab: s.tab,
    f: s.f,
    q: s.q.trim(),
    taste: tasteParam(s.taste),
    region: s.region.join(','),
    type: s.type.join(','),
    brewery: s.brewery.join(','),
    price: s.price.join(','),
    limit: s.limit.join(','),
  }
}

/** 조건 검색 조건이 하나라도 있는가 (탭 · 탭 칩은 제외) */
export function hasConditions(s: SearchState): boolean {
  return (
    !!s.q.trim() ||
    Object.keys(s.taste).length > 0 ||
    FACET_KEYS.some((k) => s[k].length > 0)
  )
}

export function clearConditions(s: SearchState): SearchState {
  return { ...emptySearch(s.tab), f: s.f }
}

export interface ConditionChip {
  id: string
  label: string
  remove: (s: SearchState) => SearchState
}

/** 적용된 조건 칩 [향 4단계 ×] */
export function conditionChips(s: SearchState, labelOf: (k: FacetKey, v: string) => string): ConditionChip[] {
  const chips: ConditionChip[] = []
  if (s.q.trim()) chips.push({ id: 'q', label: `“${s.q.trim()}”`, remove: (x) => ({ ...x, q: '' }) })
  for (const [axis, level] of Object.entries(s.taste)) {
    chips.push({
      id: 'taste' + axis,
      label: `${TASTE_AXES[Number(axis) - 1]} ${level}단계`,
      remove: (x) => {
        const t = { ...x.taste }
        delete t[Number(axis)]
        return { ...x, taste: t }
      },
    })
  }
  for (const k of FACET_KEYS) {
    for (const v of s[k]) {
      chips.push({ id: k + v, label: labelOf(k, v), remove: (x) => ({ ...x, [k]: x[k].filter((y) => y !== v) }) })
    }
  }
  return chips
}

export function toggle(values: string[], v: string): string[] {
  return values.includes(v) ? values.filter((x) => x !== v) : [...values, v]
}
