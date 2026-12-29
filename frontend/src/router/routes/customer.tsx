import type { RouteObject } from 'react-router'
import { HomeView } from '@/views/customer/HomeView'
import { DetailView } from '@/views/customer/DetailView'
import { FindSelectView, QuizView } from '@/views/customer/QuizView'
import { ResultView } from '@/views/customer/ResultView'
import { NotFoundView, QrFallbackView } from '@/views/customer/NotFoundView'

/** 고객 화면 (로그인 없음) */
export const customerRoutes: RouteObject[] = [
  { path: '/', element: <HomeView /> },
  { path: '/sake/:slug', element: <DetailView /> },
  { path: '/s/:id', element: <QrFallbackView /> },
  { path: '/find', element: <FindSelectView /> },
  { path: '/find/:flow', element: <QuizView /> },
  { path: '/result', element: <ResultView /> },
  { path: '*', element: <NotFoundView /> },
]
