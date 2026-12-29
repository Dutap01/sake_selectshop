import bottle from '@assets/design-system/img/bottle.svg'
import { cn } from '@/utils/cn'

/** 상품 사진 칸 (아이보리 바탕, 사진이 없으면 병 그림). 3:4 */
export function PhotoBox({ src, alt, className, dim }: { src: string | null | undefined; alt: string; className?: string; dim?: boolean }) {
  return (
    <div className={cn('relative aspect-[3/4] overflow-hidden bg-photo', className)}>
      {src ? (
        <img src={src} alt={alt} loading="lazy" className={cn('h-full w-full object-cover', dim && 'opacity-50 grayscale-[40%]')} />
      ) : (
        <img src={bottle} alt="" aria-hidden className={cn('absolute inset-0 m-auto h-[78%] w-auto opacity-90', dim && 'opacity-40')} />
      )}
    </div>
  )
}

export { bottle as bottleImage }
