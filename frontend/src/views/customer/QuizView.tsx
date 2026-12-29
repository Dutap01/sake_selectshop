import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { fetchFlows } from '@/api/recommend'
import { errorMessage } from '@/api/client'
import { CustomerShell } from '@/components/layout/CustomerShell'
import { Icon } from '@/components/ui/Icon'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States'
import { cn } from '@/utils/cn'
import { useIsMobile } from '@/utils/useMedia'
import { FLOW_ORDER } from './HomeView'

export const SKIP = 'skip'

/** 응답 → URL: "exp:new,style:fruity" */
export function encodeAnswers(pairs: [string, string][]): string {
  return pairs.map(([k, v]) => `${k}:${v}`).join(',')
}

export function decodeAnswers(a: string | null): [string, string][] {
  if (!a) return []
  return a.split(',').map((p) => p.split(':') as [string, string]).filter((p) => p.length === 2 && p[0] && p[1])
}

/** 모바일 "어떻게 찾아 드릴까요?" 선택 페이지 (01 취향 · 02 음식 · 03 선물) */
export function FindSelectView() {
  const flows = useQuery({ queryKey: ['flows'], queryFn: fetchFlows, staleTime: Infinity })
  return (
    <CustomerShell variant="simple">
      <div className="mx-auto max-w-[720px] px-4 py-10 pad:py-16">
        <p className="text-[12px] tracking-[0.3em] text-gold">FIND YOUR SAKE</p>
        <h1 className="mt-3 font-serif text-[28px] text-ink pad:text-[36px]">어떻게 찾아 드릴까요?</h1>
        <div className="mt-8 divide-y divide-line border-y border-line">
          {flows.isPending
            ? Array.from({ length: 3 }, (_, i) => <div key={i} className="py-6"><Skeleton className="h-14" /></div>)
            : flows.isError
              ? <ErrorState message={errorMessage(flows.error)} onRetry={() => flows.refetch()} />
              : FLOW_ORDER.map((key, i) => {
                  const f = flows.data.find((x) => x.key === key)
                  if (!f) return null
                  return (
                    <Link key={key} to={`/find/${key}`} className="flex items-center gap-5 py-6 transition-colors active:bg-hover hover:bg-hover/60">
                      <span className="font-serif text-[22px] text-gold">0{i + 1}</span>
                      <span className="flex-1">
                        <span className="block font-serif text-[19px] text-ink">{f.title}</span>
                        <span className="mt-1 block text-[14px] text-ink-sub">{f.description}</span>
                      </span>
                      <Icon name="next" className="text-gold" />
                    </Link>
                  )
                })}
        </div>
      </div>
    </CustomerShell>
  )
}

/**
 * 설문 (C-005~007): 진행 'n / 4' + 진행 막대, 선택 카드(iPad 2×2, 모바일 세로), 고르면 바로 다음.
 * 응답은 URL(?a=)에 남겨 뒤로 가기 · 새로고침에도 유지한다.
 */
export function QuizView() {
  const { flow: flowKey = '' } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const mobile = useIsMobile()
  const flows = useQuery({ queryKey: ['flows'], queryFn: fetchFlows, staleTime: Infinity })
  const pairs = decodeAnswers(params.get('a'))

  if (flows.isPending) {
    return <CustomerShell variant="simple"><div className="mx-auto max-w-[960px] px-4 py-14"><Skeleton className="h-64" /></div></CustomerShell>
  }
  if (flows.isError) {
    return <CustomerShell variant="simple"><ErrorState message={errorMessage(flows.error)} onRetry={() => flows.refetch()} className="min-h-[50vh]" /></CustomerShell>
  }
  const flow = flows.data.find((f) => f.key === flowKey)
  if (!flow) {
    return <CustomerShell variant="simple"><EmptyState title="찾을 수 없는 추천입니다" className="min-h-[50vh]" /></CustomerShell>
  }
  const step = Math.min(pairs.length, flow.questions.length - 1)
  const question = flow.questions[step]
  const total = flow.questions.length

  const choose = (optionKey: string) => {
    const next: [string, string][] = [...pairs.slice(0, step), [question.key, optionKey]]
    const a = encodeAnswers(next)
    if (next.length >= total) navigate(`/result?flow=${flow.key}&a=${encodeURIComponent(a)}`)
    else navigate(`/find/${flow.key}?a=${encodeURIComponent(a)}`)
  }
  const prev = () => {
    if (step === 0) navigate(mobile ? '/find' : '/#find')
    else navigate(`/find/${flow.key}` + (step > 1 ? `?a=${encodeURIComponent(encodeAnswers(pairs.slice(0, step - 1)))}` : ''))
  }
  const many = question.options.length

  return (
    <CustomerShell variant="simple" onBack={prev} backLabel="이전">
      <div className="mx-auto max-w-[960px] px-4 pb-16 pt-8 pad:px-8 pad:pt-12">
        <div className="flex items-center justify-between text-[14px]">
          <span className="text-gold">{flow.title}</span>
          <span className="text-ink-sub"><b className="font-medium text-ink">{step + 1}</b> / {total}</span>
        </div>
        <ProgressBar value={step + 1} max={total} className="mt-3" />

        <h1 key={question.key} className="mt-10 animate-rise font-serif text-[26px] leading-snug text-ink pad:mt-14 pad:text-[36px]">{question.title}</h1>

        <div key={question.key + '-opts'} className={cn('mt-8 grid animate-rise gap-3 pad:gap-4', many > 1 && 'pad:grid-cols-2')}>
          {question.options.map((o, i) => {
            const chosen = pairs[step]?.[0] === question.key && pairs[step]?.[1] === o.key
            return (
              <button key={o.key} type="button" onClick={() => choose(o.key)}
                className={cn('group flex min-h-[88px] items-center gap-5 rounded-2xl border px-6 py-5 text-left transition-colors pad:min-h-[128px] pad:flex-col pad:items-start pad:justify-between pad:px-7 pad:py-6',
                  chosen ? 'border-gold bg-gold/10' : 'border-line-strong hover:border-gold hover:bg-hover')}>
                <span className="font-serif text-[15px] text-gold">{String.fromCharCode(65 + i)}</span>
                <span className="flex-1 pad:flex-none">
                  <span className="block font-serif text-[20px] text-ink pad:text-[22px]">{o.label}</span>
                  {o.desc && <span className="mt-1 block text-[14px] text-ink-sub">{o.desc}</span>}
                </span>
              </button>
            )
          })}
        </div>

        <div className="mt-8 flex items-center justify-between">
          <button type="button" onClick={prev} className="inline-flex h-11 items-center gap-1 text-[15px] text-ink-sub hover:text-gold">
            <Icon name="back" size={18} /> 이전
          </button>
          <button type="button" onClick={() => choose(SKIP)} className="inline-flex h-11 items-center rounded-full border border-line-strong px-5 text-[15px] text-ink-sub hover:border-gold hover:text-gold">
            잘 모르겠어요
          </button>
        </div>
      </div>
    </CustomerShell>
  )
}
