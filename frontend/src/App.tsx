import { useEffect, useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from 'react-router'
import { fetchQrEntry } from '@/api/products'
import { useModeStore } from '@/stores/modeStore'
import { ToastHost } from '@/components/ui/Toast'
import { router } from '@/router'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 20_000 },
  },
})

/**
 * 가격 모드 초기화 (QR 코드 처리, 5-3).
 * /s/{id}?c={코드} 로 들어오면 서버가 코드 → 모드를 정해 불투명 토큰을 준다. 이 브라우저에 저장하고 /sake/{slug} 로 바꾼다.
 * 폐기된(재발급) 코드는 토큰을 지우고 기본 모드로. 코드 없이 들어오면 저장된 모드를 그대로 쓴다.
 */
function usePriceModeInit(): boolean {
  const [ready, setReady] = useState(() => !/^\/s\/[^/]+/.test(window.location.pathname))
  useEffect(() => {
    if (ready) return
    const id = window.location.pathname.split('/')[2]
    const code = new URLSearchParams(window.location.search).get('c')
    fetchQrEntry(id, code)
      .then((entry) => {
        const store = useModeStore.getState()
        if (!entry.keepMode) store.setFromQr(entry.modeToken)
        else if (!store.viaQr) store.setFromQr(store.token)
        window.history.replaceState(null, '', '/sake/' + encodeURIComponent(entry.detail.slug))
      })
      .catch(() => {
        /* 실패하면 /s/:id 화면이 오류 · 다시 시도를 보여 준다 */
      })
      .finally(() => setReady(true))
  }, [ready])
  return ready
}

export function App() {
  const ready = usePriceModeInit()
  return (
    <QueryClientProvider client={queryClient}>
      {ready ? <RouterProvider router={router} /> : <div className="bg-page min-h-dvh" aria-busy="true" />}
      <ToastHost />
    </QueryClientProvider>
  )
}
