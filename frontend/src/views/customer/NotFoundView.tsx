import { Link, useParams, useSearchParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Navigate } from 'react-router'
import { fetchQrEntry } from '@/api/products'
import { errorMessage } from '@/api/client'
import { CustomerShell } from '@/components/layout/CustomerShell'
import { EmptyState, ErrorState } from '@/components/ui/States'

export function NotFoundView() {
  return (
    <CustomerShell variant="simple">
      <EmptyState className="min-h-[60vh]" title="페이지를 찾을 수 없습니다"
        action={<Link to="/" className="inline-flex h-12 items-center rounded-full border border-gold px-6 text-[15px] text-gold">처음으로</Link>} />
    </CustomerShell>
  )
}

/** QR 주소 처리(App)가 실패했을 때: 오류 + 다시 시도 */
export function QrFallbackView() {
  const { id = '' } = useParams()
  const [params] = useSearchParams()
  const q = useQuery({ queryKey: ['qr', id, params.get('c')], queryFn: () => fetchQrEntry(id, params.get('c')), retry: 0 })
  if (q.data) return <Navigate to={'/sake/' + encodeURIComponent(q.data.detail.slug)} replace />
  return (
    <CustomerShell variant="simple">
      {q.isError ? (
        <ErrorState className="min-h-[60vh]" message={errorMessage(q.error)} onRetry={() => window.location.reload()} />
      ) : (
        <div className="min-h-[60vh]" aria-busy="true" />
      )}
    </CustomerShell>
  )
}
