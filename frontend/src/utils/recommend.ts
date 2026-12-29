/**
 * 추천 점수 계산 (백엔드 RecommendService 와 같은 공식, 6장).
 * 실제 추천은 서버가 계산한다. 이 파일은 mock 데이터 · 관리자 화면 점검 · 테스트에 쓴다.
 */

/** 맛유사도 = 1 − Σ wᵢ·|목표ᵢ − 상품ᵢ| / (4·Σ wᵢ). 가중치 합이 0 이면 fallback */
export function tasteSimilarity(target: number[], weights: number[], taste: number[] | null, fallback = 0.5): number {
  if (!taste) return fallback
  let sumW = 0
  let sum = 0
  for (let i = 0; i < 6; i++) {
    sumW += weights[i]
    sum += weights[i] * Math.abs(target[i] - taste[i])
  }
  return sumW <= 0 ? fallback : 1 - sum / (4 * sumW)
}

/** 태그점수 = 일치 태그 수 / 요구 태그 수 (요구 없음 0.5). "한정|계절 한정" 은 둘 중 하나면 일치 */
export function tagScore(required: string[], tags: string[]): number {
  if (required.length === 0) return 0.5
  const matched = required.filter((r) => r.split('|').some((alt) => tags.includes(alt.trim()))).length
  return matched / required.length
}

export interface ScoreInput {
  target: number[]
  weights: number[]
  requiredTags: string[]
  profile?: 'beginner' | 'enthusiast'
  gift?: boolean
}

export interface ScoreSake {
  taste: number[] | null
  tags: string[]
  staffPick: boolean
}

/** 총점 = 0.6·맛유사도 + 0.3·태그점수 + 보너스 (선물 플로우 0.4 / 0.5) */
export function totalScore(input: ScoreInput, sake: ScoreSake): number {
  const tw = input.gift ? 0.4 : 0.6
  const gw = input.gift ? 0.5 : 0.3
  let bonus = 0
  if (sake.staffPick) bonus += 0.05
  if (input.profile === 'beginner' && sake.tags.includes('입문')) bonus += 0.05
  if (input.profile === 'enthusiast' && (sake.tags.includes('한정') || sake.tags.includes('계절 한정'))) bonus += 0.05
  return tw * tasteSimilarity(input.target, input.weights, sake.taste) + gw * tagScore(input.requiredTags, sake.tags) + bonus
}

/** 단맛과 드라이가 함께 높으면 점검 (A-004 안내 · A-007 "점검") */
export function needsTasteCheck(taste: number[] | null | undefined): boolean {
  return !!taste && taste[0] + taste[1] >= 8
}
