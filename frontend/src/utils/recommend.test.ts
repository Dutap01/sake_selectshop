import { describe, expect, it } from 'vitest'
import { mockSakes } from '@/mocks/sakes'
import { needsTasteCheck, tagScore, tasteSimilarity, totalScore } from './recommend'
import { dineFromRetail, priceText, bandOf } from './price'
import { conditionChips, parseSearch, toSearchParams } from './search'

const FRUITY = [3, 3, 3, 2, 2, 5]
const ONES = [1, 1, 1, 1, 1, 1]

describe('추천 점수 (6-3)', () => {
  it('목표와 같은 맛이면 맛유사도 1', () => {
    expect(tasteSimilarity(FRUITY, ONES, FRUITY)).toBe(1)
  })

  it('모든 축이 4씩 차이나면 0', () => {
    expect(tasteSimilarity([1, 1, 1, 1, 1, 1], ONES, [5, 5, 5, 5, 5, 5])).toBe(0)
  })

  it('가중치 0(잘 모르겠어요)인 축은 계산에서 빠진다', () => {
    const w = [1, 1, 1, 1, 1, 0]
    expect(tasteSimilarity(FRUITY, w, [3, 3, 3, 2, 2, 1])).toBe(1)
  })

  it('요구 태그가 없으면 태그점수 0.5, 대안 태그는 하나만 맞아도 일치', () => {
    expect(tagScore([], ['선물'])).toBe(0.5)
    expect(tagScore(['한정|계절 한정', '선물'], ['계절 한정'])).toBe(0.5)
  })

  it('화사한 과일향을 고르면 과일향 사케가 드라이한 사케보다 높다', () => {
    const input = { target: FRUITY, weights: ONES, requiredTags: [] }
    const [fruity, dry] = [mockSakes[0], mockSakes[1]]
    expect(totalScore(input, fruity)).toBeGreaterThan(totalScore(input, dry))
  })

  it('입문자 + 입문 태그 보너스 0.05', () => {
    const s = { taste: FRUITY, tags: ['입문'], staffPick: false }
    const a = totalScore({ target: FRUITY, weights: ONES, requiredTags: [] }, s)
    const b = totalScore({ target: FRUITY, weights: ONES, requiredTags: [], profile: 'beginner' }, s)
    expect(b - a).toBeCloseTo(0.05)
  })

  it('단맛 + 드라이 ≥ 8 이면 점검', () => {
    expect(needsTasteCheck([4, 4, 3, 3, 3, 3])).toBe(true)
    expect(needsTasteCheck([3, 4.5, 3, 3, 3, 3])).toBe(false)
  })
})

describe('가격 (5-2)', () => {
  it('현재 모드 가격이 없으면 가격 문의', () => {
    expect(priceText(null)).toBe('가격 문의')
    expect(priceText(68000)).toBe('68,000원')
  })

  it('매장가 = 소매가 × 배율, 1,000원 반올림', () => {
    expect(dineFromRetail(38_000, 1.6)).toBe(61_000)
    expect(dineFromRetail(null, 1.6)).toBeNull()
  })

  it('가격대', () => {
    expect(bandOf(29_999)).toBe('p1')
    expect(bandOf(30_000)).toBe('p2')
    expect(bandOf(100_000)).toBe('p4')
  })
})

describe('조건 검색 URL (7장)', () => {
  it('taste=1:4,5:4 를 읽고 다시 쓴다', () => {
    const s = parseSearch(new URLSearchParams('taste=1:4,5:4&region=3,7&price=p2'))
    expect(s.taste).toEqual({ 1: 4, 5: 4 })
    expect(s.region).toEqual(['3', '7'])
    expect(toSearchParams(s).toString()).toBe('taste=1%3A4%2C5%3A4&region=3%2C7&price=p2')
  })

  it('조건 칩을 하나씩 해제', () => {
    const s = parseSearch(new URLSearchParams('taste=6:4&price=p2'))
    const chips = conditionChips(s, (_k, v) => v)
    expect(chips.map((c) => c.label)).toEqual(['향 4단계', 'p2'])
    expect(chips[0].remove(s).taste).toEqual({})
  })
})
