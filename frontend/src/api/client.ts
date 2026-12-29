import { isKiosk, useModeStore } from '@/stores/modeStore'

/** fetch 래퍼: 가격 모드 헤더(불투명 토큰) · CSRF 헤더 · 오류 메시지 처리 */
export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

function cookie(name: string): string | null {
  const m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'))
  return m ? decodeURIComponent(m[1]) : null
}

interface Options {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  body?: unknown
  form?: FormData
  signal?: AbortSignal
}

/** 시연 모드(VITE_DEMO=1): 백엔드 대신 브라우저 안의 예시 데이터로 답한다 (src/demo). 일반 빌드에는 들어가지 않는다. */
const DEMO = import.meta.env.VITE_DEMO === '1'

async function demoApi<T>(path: string, opts: Options): Promise<T> {
  const { handle, DemoError } = await import('@/demo/server')
  try {
    const out = await handle({
      method: opts.method ?? 'GET', path, body: opts.body, form: opts.form,
      token: useModeStore.getState().token, device: isKiosk() ? 'kiosk' : 'phone',
    })
    return (out === undefined ? undefined : structuredClone(out)) as T
  } catch (e) {
    if (e instanceof DemoError) throw new ApiError(e.status, e.message)
    console.error(e)
    throw new ApiError(500, '요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.')
  }
}

export async function api<T>(path: string, opts: Options = {}): Promise<T> {
  if (DEMO) return demoApi<T>(path, opts)
  const method = opts.method ?? 'GET'
  const headers: Record<string, string> = { Accept: 'application/json' }
  const token = useModeStore.getState().token
  if (token) headers['X-Sake-Pm'] = token
  headers['X-Sake-Device'] = isKiosk() ? 'kiosk' : 'phone'
  if (method !== 'GET') {
    if (!cookie('XSRF-TOKEN')) await fetch('/api/health', { credentials: 'same-origin' })
    const xsrf = cookie('XSRF-TOKEN')
    if (xsrf) headers['X-XSRF-TOKEN'] = xsrf
  }
  let body: BodyInit | undefined
  if (opts.form) {
    body = opts.form
  } else if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(opts.body)
  }
  let res: Response
  try {
    res = await fetch(path, { method, headers, body, credentials: 'same-origin', signal: opts.signal })
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    throw new ApiError(0, '네트워크에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.')
  }
  if (!res.ok) {
    let message = res.status === 401 ? '로그인이 필요합니다.' : '요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.'
    try {
      const data = await res.json()
      if (data?.message) message = data.message
    } catch {
      /* 본문 없음 */
    }
    throw new ApiError(res.status, message)
  }
  if (res.status === 204) return undefined as T
  const text = await res.text()
  return (text ? JSON.parse(text) : undefined) as T
}

/** 쿼리 문자열 (빈 값은 뺀다) */
export function qs(params: Record<string, string | number | null | undefined>): string {
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== null && v !== undefined && v !== '') p.set(k, String(v))
  }
  const s = p.toString()
  return s ? '?' + s : ''
}

export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : '알 수 없는 오류가 발생했습니다.'
}
