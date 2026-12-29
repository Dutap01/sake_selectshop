import type { Dashboard, Range, SalesReport } from '@/types'
import { api, qs } from './client'

export const fetchDashboard = (range: Range) => api<Dashboard>('/api/admin/dashboard' + qs({ range }))

export const fetchSales = (range: Range, sort: 'qty' | 'sales') => api<SalesReport>('/api/admin/sales' + qs({ range, sort }))
