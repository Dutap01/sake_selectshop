import type {
  AdminProduct, BulkItem, DeleteResult, HistoryEntry, ImportResult, MasterItem, MasterKind, PhotoView, PriceMode,
  ProductDetailAdmin, ProductForm, QrItem, Tag, TagGroup, TasteRow,
} from '@/types'
import { api, qs } from './client'

// 인증
export const fetchMe = () => api<{ email: string }>('/api/admin/auth/me')
export const login = (email: string, password: string) =>
  api<{ email: string }>('/api/admin/auth/login', { method: 'POST', body: { email, password } })
export const logout = () => api<void>('/api/admin/auth/logout', { method: 'POST' })
export const requestReset = (email: string) =>
  api<{ message: string }>('/api/admin/auth/reset-request', { method: 'POST', body: { email } })
export const resetPassword = (token: string, password: string) =>
  api<{ message: string }>('/api/admin/auth/reset', { method: 'POST', body: { token, password } })
export const changePassword = (current: string, password: string) =>
  api<{ message: string }>('/api/admin/auth/password', { method: 'PUT', body: { current, password } })

// 상품
export const fetchAdminProducts = () => api<AdminProduct[]>('/api/admin/products')
export const saveBulk = (items: BulkItem[]) => api<AdminProduct[]>('/api/admin/products/bulk', { method: 'POST', body: { items } })
export const fetchAdminProduct = (id: number) => api<ProductDetailAdmin>('/api/admin/products/' + id)
export const createProduct = (form: ProductForm) => api<{ id: number }>('/api/admin/products', { method: 'POST', body: form })
export const updateProduct = (id: number, form: ProductForm) =>
  api<ProductDetailAdmin>('/api/admin/products/' + id, { method: 'PUT', body: form })
export const uploadPhotos = (id: number, files: File[]) => {
  const form = new FormData()
  files.forEach((f) => form.append('files', f))
  return api<PhotoView[]>(`/api/admin/products/${id}/photos`, { method: 'POST', form })
}
export const setMainPhoto = (id: number, photoId: number) =>
  api<PhotoView[]>(`/api/admin/products/${id}/photos/${photoId}/main`, { method: 'PUT' })
export const removePhoto = (id: number, photoId: number) =>
  api<PhotoView[]>(`/api/admin/products/${id}/photos/${photoId}`, { method: 'DELETE' })
export const importCsv = (file: File) => {
  const form = new FormData()
  form.append('file', file)
  return api<ImportResult>('/api/admin/products/import', { method: 'POST', form })
}

// 태그 · 맛점수
export interface TagUpsert { name: string; grp: TagGroup; visible: boolean; sortOrder: number; active: boolean }
export const fetchTags = () => api<Tag[]>('/api/admin/tags')
export const createTag = (t: TagUpsert) => api<{ id: number }>('/api/admin/tags', { method: 'POST', body: t })
export const updateTag = (id: number, t: TagUpsert) => api<void>('/api/admin/tags/' + id, { method: 'PUT', body: t })
export const deleteTag = (id: number) => api<DeleteResult>('/api/admin/tags/' + id, { method: 'DELETE' })
export const fetchTastes = () => api<TasteRow[]>('/api/admin/tastes')
export const saveTastes = (items: { sakeId: number; taste: number[] }[]) =>
  api<TasteRow[]>('/api/admin/tastes', { method: 'PUT', body: { items } })

// 마스터
export interface MasterUpsert {
  name: string; nameJa?: string | null; province?: string | null; regionId?: number | null; sortOrder: number; active: boolean
}
export const fetchMasters = (kind: MasterKind) => api<MasterItem[]>('/api/admin/masters/' + kind)
export const createMaster = (kind: MasterKind, m: MasterUpsert) =>
  api<{ id: number }>('/api/admin/masters/' + kind, { method: 'POST', body: m })
export const updateMaster = (kind: MasterKind, id: number, m: MasterUpsert) =>
  api<void>(`/api/admin/masters/${kind}/${id}`, { method: 'PUT', body: m })
export const deleteMaster = (kind: MasterKind, id: number) =>
  api<DeleteResult>(`/api/admin/masters/${kind}/${id}`, { method: 'DELETE' })

// QR
export const fetchQr = (mode: PriceMode) => api<QrItem[]>('/api/admin/qr' + qs({ mode }))
export const issueQr = (sakeIds: number[], mode: PriceMode, reissue: boolean) =>
  api<QrItem[]>('/api/admin/qr', { method: 'POST', body: { sakeIds, mode, reissue } })

// 설정 · 이력
export const fetchSettings = () => api<Record<string, string>>('/api/admin/settings')
export const saveSettings = (s: Record<string, string>) =>
  api<Record<string, string>>('/api/admin/settings', { method: 'PUT', body: s })
export const changePin = (pin: string) => api<{ message: string }>('/api/admin/settings/pin', { method: 'PUT', body: { pin } })
export const fetchHistory = (days: number, q: string) => api<HistoryEntry[]>('/api/admin/history' + qs({ days, q }))
