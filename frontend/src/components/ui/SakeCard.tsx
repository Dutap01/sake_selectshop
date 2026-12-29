import { Link } from 'react-router'
import type { Sake } from '@/types'
import { cn } from '@/utils/cn'
import { priceText } from '@/utils/price'
import { PhotoBox } from './Bottle'
import { SoldOutBadge } from './SoldOutBadge'

/**
 * 고객 상품 카드: 아이보리 사진 칸 + 분류 · 지역, 명조 이름, 일본어명, 양조장, 골드 가격.
 * SOLD OUT 은 흐리게 + 배지.
 */
export function SakeCard({ sake, to, onClick, className }: { sake: Sake; to?: string; onClick?: () => void; className?: string }) {
  const soldOut = sake.state === 'SOLD_OUT'
  return (
    <Link
      to={to ?? `/sake/${encodeURIComponent(sake.slug)}`}
      onClick={onClick}
      className={cn('group block focus:outline-none focus-visible:ring-2 focus-visible:ring-gold', soldOut && 'opacity-55', className)}
    >
      <div className="relative">
        <PhotoBox src={sake.photo} alt={sake.name} dim={soldOut} className="transition-transform duration-300 group-hover:scale-[1.01]" />
        <SoldOutBadge text={sake.badge} className="absolute left-3 top-3" />
      </div>
      <div className="pt-3.5">
        <p className="truncate text-[12px] tracking-wide text-ink-sub">
          {[sake.type, sake.region].filter(Boolean).join(' · ')}
        </p>
        <h3 className="mt-1 line-clamp-2 font-serif text-[17px] leading-snug text-ink pad:text-[18px]">{sake.name}</h3>
        {sake.nameJa && <p className="mt-0.5 truncate text-[13px] text-ink-sub">{sake.nameJa}</p>}
        {sake.brewery && <p className="mt-1 truncate text-[13px] text-ink-sub/80">{sake.brewery}</p>}
        <p className={cn('mt-2 text-[16px] font-medium text-gold', soldOut && 'line-through decoration-ink-sub/70')}>
          {priceText(sake.price)}
          {sake.price !== null && sake.volumeMl && <span className="ml-1.5 text-[12px] font-normal text-ink-sub">{sake.volumeMl}ml</span>}
        </p>
      </div>
    </Link>
  )
}

export function SakeCardSkeleton() {
  return (
    <div>
      <div className="skeleton aspect-[3/4]" />
      <div className="skeleton mt-4 h-3 w-1/2 rounded" />
      <div className="skeleton mt-2 h-4 w-4/5 rounded" />
      <div className="skeleton mt-2 h-3 w-1/3 rounded" />
    </div>
  )
}
