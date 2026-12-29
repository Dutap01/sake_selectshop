import type { RouteObject } from 'react-router'
import { AdminShell } from '@/components/layout/AdminShell'
import { RequireAdmin } from '@/router/guards'
import { LoginView, ResetPasswordView } from '@/views/admin/LoginView'
import { DashboardView } from '@/views/admin/DashboardView'
import { SalesView } from '@/views/admin/SalesView'
import { ProductsView } from '@/views/admin/ProductsView'
import { EditView } from '@/views/admin/EditView'
import { TagsView } from '@/views/admin/TagsView'
import { MastersView } from '@/views/admin/MastersView'
import { QrView } from '@/views/admin/QrView'
import { SettingsView } from '@/views/admin/SettingsView'
import { HistoryView } from '@/views/admin/HistoryView'

/** 관리자 화면 (계정 1개, 로그인 가드만) */
export const adminRoutes: RouteObject[] = [
  { path: '/admin/login', element: <LoginView /> },
  { path: '/admin/reset-password', element: <ResetPasswordView /> },
  {
    path: '/admin',
    element: (
      <RequireAdmin>
        <AdminShell />
      </RequireAdmin>
    ),
    children: [
      { index: true, element: <DashboardView /> },
      { path: 'sales', element: <SalesView /> },
      { path: 'products', element: <ProductsView /> },
      { path: 'products/new', element: <EditView /> },
      { path: 'products/:id', element: <EditView /> },
      { path: 'tags', element: <TagsView /> },
      { path: 'masters', element: <MastersView /> },
      { path: 'qr', element: <QrView /> },
      { path: 'settings', element: <SettingsView /> },
      { path: 'history', element: <HistoryView /> },
    ],
  },
]
