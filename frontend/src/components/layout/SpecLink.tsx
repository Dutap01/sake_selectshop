import { Icon } from '@/components/ui/Icon'
import { cn } from '@/utils/cn'

/**
 * 화면명세서로 가는 버튼. 고객 화면 하단 바 · 관리자 대시보드에 둔다.
 * 명세서 · 디자인가이드는 frontend/assets/design-system/ 의 독립 HTML (같은 폴더의 css · js 로 동작).
 * 운영에서 숨기려면 빌드 환경변수 VITE_SHOW_SPEC_LINK=false.
 */
const ref = (name: string) => `/assets/design-system/${encodeURIComponent(name)}.html`
export const SPEC_URL = ref('화면명세서')
export const GUIDE_URL = ref('디자인가이드')
export const SHOW_SPEC_LINK = import.meta.env.VITE_SHOW_SPEC_LINK !== 'false'

export function SpecLink({ tone, className }: { tone: 'dark' | 'light'; className?: string }) {
  if (!SHOW_SPEC_LINK) return null
  return (
    <a href={SPEC_URL} target="_blank" rel="noreferrer"
      className={cn('inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-[14px] transition-colors',
        tone === 'dark' ? 'border border-line-strong text-ink-sub hover:border-gold hover:text-gold'
          : 'border border-admin-line bg-white text-primary hover:border-gold-deep/60',
        className)}>
      <Icon name="info" size={16} /> 화면명세서
    </a>
  )
}
