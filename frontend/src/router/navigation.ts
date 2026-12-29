import type { IconName } from '@/components/ui/Icon'

/** 관리자 메뉴: 운영 · 상품 데이터 · 추천 · 설정 */
export interface NavItem {
  to: string
  label: string
  icon: IconName
  /** 확장 범위(1차에서 만들지 않음) */
  disabled?: boolean
}

export const ADMIN_NAV: { group: string; items: NavItem[] }[] = [
  {
    group: '운영',
    items: [
      { to: '/admin', label: '대시보드', icon: 'grid' },
      { to: '/admin/sales', label: '판매 현황', icon: 'chart' },
      { to: '/admin/products', label: '상품 관리', icon: 'box' },
      { to: '/admin/qr', label: 'QR 출력', icon: 'qr' },
    ],
  },
  {
    group: '상품 데이터',
    items: [
      { to: '/admin/tags', label: '맛점수 · 태그', icon: 'tag' },
      { to: '/admin/masters', label: '마스터 데이터', icon: 'db' },
    ],
  },
  {
    group: '추천',
    items: [
      { to: '/admin/recommend', label: '추천 설정 (확장)', icon: 'spark', disabled: true },
      { to: '/admin/analytics', label: '추천 분석 (확장)', icon: 'chart', disabled: true },
    ],
  },
  {
    group: '설정',
    items: [
      { to: '/admin/settings', label: '환경설정', icon: 'gear' },
      { to: '/admin/history', label: '변경 이력', icon: 'history' },
    ],
  },
]
