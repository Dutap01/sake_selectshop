import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { login, requestReset, resetPassword } from '@/api/admin'
import { errorMessage } from '@/api/client'
import { useAuthStore } from '@/stores/authStore'
import { Button, Field, Input } from '@/components/ui/Form'

function AuthFrame({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-admin flex min-h-dvh items-center justify-center p-5">
      <div className="w-full max-w-[420px] rounded-card bg-white/82 p-9 shadow-card">
        <p className="text-[10px] tracking-[0.32em] text-gold-deep">SAKE SELECT</p>
        <h1 className="mt-2 font-serif text-[26px] font-semibold text-primary">{title}</h1>
        <div className="mt-7">{children}</div>
      </div>
    </div>
  )
}

/** 관리자 로그인 (A-001): 이메일 · 비밀번호, 5회 틀리면 10분 잠금, 비밀번호 재설정 메일 */
export function LoginView() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const setEmail = useAuthStore((s) => s.setEmail)
  const [mode, setMode] = useState<'login' | 'reset'>('login')
  const demo = import.meta.env.VITE_DEMO === '1'   // 시연 모드: 시연 계정을 미리 채워 둔다
  const [email, setEmailInput] = useState(demo ? 'admin@example.com' : '')
  const [password, setPassword] = useState(demo ? 'admin1234' : '')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      if (mode === 'login') {
        const me = await login(email, password)
        setEmail(me.email)
        const next = params.get('next')
        navigate(next && next.startsWith('/admin') ? next : '/admin', { replace: true })
      } else {
        const r = await requestReset(email)
        setNotice(r.message)
      }
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthFrame title={mode === 'login' ? '관리자 로그인' : '비밀번호 재설정'}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="이메일">
          <Input type="email" autoComplete="username" required value={email} onChange={(e) => setEmailInput(e.target.value)} />
        </Field>
        {mode === 'login' && (
          <Field label="비밀번호">
            <Input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
        )}
        {error && <p role="alert" className="rounded-xl bg-warn-bg px-4 py-3 text-[14px] text-warn">{error}</p>}
        {notice && <p className="rounded-xl bg-cream px-4 py-3 text-[14px] text-primary">{notice}</p>}
        {demo && mode === 'login' && (
          <p className="rounded-xl bg-cream px-4 py-3 text-[13px] text-primary">
            시연 모드 — 시연 계정 admin@example.com / admin1234 · 직원 PIN 1234. 고친 내용은 이 브라우저에만 저장됩니다.
          </p>
        )}
        <Button type="submit" variant="primary" className="w-full" disabled={busy}>
          {mode === 'login' ? '로그인' : '재설정 링크 받기'}
        </Button>
      </form>
      <button type="button" onClick={() => { setMode(mode === 'login' ? 'reset' : 'login'); setError(null); setNotice(null) }}
        className="mt-5 h-11 w-full text-[14px] text-gold-deep hover:underline">
        {mode === 'login' ? '비밀번호를 잊으셨나요?' : '로그인으로 돌아가기'}
      </button>
    </AuthFrame>
  )
}

/** 메일 링크(30분 유효)로 새 비밀번호 정하기 */
export function ResetPasswordView() {
  const [params] = useSearchParams()
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (pw !== pw2) return setError('두 비밀번호가 다릅니다.')
    try {
      setDone((await resetPassword(params.get('token') ?? '', pw)).message)
      setError(null)
    } catch (err) {
      setError(errorMessage(err))
    }
  }
  return (
    <AuthFrame title="새 비밀번호">
      {done ? (
        <>
          <p className="text-[15px] text-primary">{done}</p>
          <Link to="/admin/login" className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-full bg-primary text-white">로그인</Link>
        </>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="새 비밀번호 (8자 이상)"><Input type="password" minLength={8} required value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
          <Field label="한 번 더"><Input type="password" minLength={8} required value={pw2} onChange={(e) => setPw2(e.target.value)} /></Field>
          {error && <p role="alert" className="rounded-xl bg-warn-bg px-4 py-3 text-[14px] text-warn">{error}</p>}
          <Button type="submit" variant="primary" className="w-full">바꾸기</Button>
        </form>
      )}
    </AuthFrame>
  )
}
