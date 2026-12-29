import type { Sake } from '@/types'

/**
 * mock 데이터 (백엔드 연결 전 화면 작업 · 프론트 테스트용).
 * 상품명 · 양조장 · 가격은 모두 가상의 예시다. 실제 화면은 /api 응답을 쓴다.
 */
export interface MockSake extends Sake {
  taste: number[] | null
  tags: string[]
  staffPick: boolean
}

const base = { nameJa: null, volumeMl: 720, restockDate: null, badge: null, photo: null, tagline: null }

export const mockSakes: MockSake[] = [
  { ...base, id: 1, slug: 'hakuun-junmai-daiginjo', name: '하쿠운 준마이 다이긴조', brewery: '하쿠운도 주조', region: '니가타',
    type: '준마이 다이긴조', price: 68_000, state: 'ON_SALE', taste: [3, 3, 3, 2, 2, 5], tags: ['선물', '흰살생선'], staffPick: true },
  { ...base, id: 2, slug: 'hakuun-honjozo', name: '하쿠운 혼조조 카라구치', brewery: '하쿠운도 주조', region: '니가타',
    type: '혼조조', price: 24_000, state: 'ON_SALE', taste: [1.5, 5, 2.5, 2, 2, 1.5], tags: ['입문', '구이'], staffPick: false },
  { ...base, id: 3, slug: 'kasumi-nigori', name: '가스미 니고리', brewery: '가스미다니 양조', region: '교토',
    type: '니고리', price: 27_000, state: 'ON_SALE', taste: [4.5, 1.5, 2.5, 3, 4, 2.5], tags: ['디저트', '입문'], staffPick: false },
  { ...base, id: 4, slug: 'tsukikage-yamahai', name: '쓰키카게 야마하이 준마이', brewery: '쓰키카게 주조', region: '아키타',
    type: '준마이', price: 33_000, state: 'ON_SALE', taste: [2, 3, 3.5, 4.5, 4.5, 2], tags: ['숙성', '구이', '애호가'], staffPick: false },
  { ...base, id: 5, slug: 'minase-namazake', name: '미나세 나마자케 하루', brewery: '미나세가와 양조', region: '야마가타',
    type: '준마이 긴조', price: 42_000, state: 'SOLD_OUT', badge: 'SOLD OUT', taste: [3, 3, 3.5, 2.5, 2.5, 4.5],
    tags: ['계절 한정'], staffPick: false },
]
