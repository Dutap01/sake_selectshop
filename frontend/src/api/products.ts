import type { Boot, ProductList, QrEntry, SakeDetail } from '@/types'
import { api, qs } from './client'
import type { SearchState } from '@/utils/search'
import { toApiParams } from '@/utils/search'

export const fetchBoot = () => api<Boot>('/api/boot')

export const fetchProducts = (s: SearchState, signal?: AbortSignal) =>
  api<ProductList>('/api/products' + qs(toApiParams(s)), { signal })

export const fetchDetail = (slug: string) => api<SakeDetail>('/api/products/' + encodeURIComponent(slug))

export const fetchQrEntry = (id: string, code: string | null) =>
  api<QrEntry>('/api/s/' + encodeURIComponent(id) + qs({ c: code }))
