import { useEffect } from 'react'
import { useBlocker } from 'react-router'

/** 저장 안 하고 나가면 확인 창 (화면 이동 · 새로고침 · 탭 닫기) */
export function useUnsavedGuard(dirty: boolean, message = '저장하지 않은 변경이 있습니다. 나가면 변경 내용이 사라집니다. 나갈까요?') {
  // 같은 화면 안에서 필터 · 검색어(쿼리)만 바꾸는 이동은 막지 않는다
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    dirty && currentLocation.pathname !== nextLocation.pathname)

  useEffect(() => {
    if (blocker.state !== 'blocked') return
    if (window.confirm(message)) blocker.proceed()
    else blocker.reset()
  }, [blocker, message])

  useEffect(() => {
    if (!dirty) return
    const onUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', onUnload)
    return () => window.removeEventListener('beforeunload', onUnload)
  }, [dirty])
}
