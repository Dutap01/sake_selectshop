import type { PinResult, QuizFlow, RecommendResult } from '@/types'
import { api } from './client'

export const fetchFlows = () => api<QuizFlow[]>('/api/recommend/flows')

export const postRecommend = (flow: string, answers: Record<string, string>) =>
  api<RecommendResult>('/api/recommend', { method: 'POST', body: { flow, answers } })

export const postRecoClick = (logId: number, sakeId: number) =>
  api<void>(`/api/recommend/${logId}/click`, { method: 'POST', body: { sakeId } })

export const verifyPin = (pin: string) => api<PinResult>('/api/staff/verify-pin', { method: 'POST', body: { pin } })
