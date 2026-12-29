/** 고객 · 관리자 화면 공통 타입 (백엔드 응답과 같은 모양) */

/** 판매상태 5종 (운영자가 고르는 값) */
export type SaleStatus = 'ON_SALE' | 'SOLD_OUT' | 'RESTOCK_SOON' | 'SEASON_END' | 'HIDDEN'

/** 관리자 화면에서만 쓰는 가격 모드 값. 고객 화면은 불투명 토큰만 다룬다 */
export type PriceMode = 'DINE' | 'RETAIL'

export type StockReason = 'SALE' | 'RESTOCK' | 'DAMAGE' | 'TASTING' | 'ADJUST'

export type TagGroup = 'STYLE' | 'PAIRING' | 'TARGET' | 'SEASON' | 'ETC'

/** 맛 6축: 단맛 · 드라이 · 산미 · 감칠맛 · 바디 · 향 (1~5) */
export type TasteScore = [number, number, number, number, number, number]

export const TASTE_AXES = ['단맛', '드라이', '산미', '감칠맛', '바디', '향'] as const

/** 손님 화면 상품 카드 (가격은 현재 모드 1개, null = 가격 문의) */
export interface Sake {
  id: number
  slug: string
  name: string
  nameJa: string | null
  brewery: string | null
  region: string | null
  type: string | null
  price: number | null
  volumeMl: number | null
  state: SaleStatus
  restockDate: string | null
  badge: string | null
  photo: string | null
  tagline: string | null
}

export interface Facet {
  key: string
  label: string
  count: number
  selected: boolean
}

export interface Facets {
  price: Facet[]
  region: Facet[]
  type: Facet[]
  brewery: Facet[]
  limit: Facet[]
  /** taste[축][단계-1] = 그 단계를 고르면 나오는 결과 수 */
  taste: number[][]
}

export interface TabChip {
  key: string
  label: string
  count: number
}

export interface ProductList {
  items: Sake[]
  total: number
  facets: Facets
  tabChips: TabChip[]
}

export interface InfoRow {
  label: string
  value: string
}

export interface SakeDetail {
  state: SaleStatus
  message: string | null
  id: number | null
  slug: string
  name: string | null
  nameJa: string | null
  tagline: string | null
  brewery: string | null
  region: string | null
  type: string | null
  price: number | null
  volumeMl: number | null
  restockDate: string | null
  badge: string | null
  photos: string[]
  taste: TasteScore | null
  tastingNote: string | null
  tastingKeywords: string[]
  foods: string[]
  serveTemps: string[]
  info: InfoRow[]
  smv: number | null
  acidity: number | null
  smvDisplay: 'SHOW' | 'COLLAPSE' | 'HIDE' | null
  story: string | null
  similar: Sake[]
}

export interface ModeView {
  label: string
  footer: string
}

export interface Option {
  key: string
  label: string
}

export interface Boot {
  storeName: string
  homeLabel: string
  homeTitle: string
  homeSubtitle: string
  photoBg: string
  soldoutDisplay: 'DIM' | 'HIDE'
  idleReset: boolean
  idleSeconds: number
  mode: ModeView
  axes: string[]
  priceBands: Option[]
  styles: Option[]
}

export interface QrEntry {
  modeToken: string | null
  keepMode: boolean
  mode: ModeView
  detail: SakeDetail
}

// ---- 추천

export interface QuizOption {
  key: string
  label: string
  desc: string | null
}

export interface QuizQuestion {
  key: string
  title: string
  options: QuizOption[]
}

export interface QuizFlow {
  key: 'taste' | 'food' | 'gift'
  title: string
  label: string
  description: string
  questions: QuizQuestion[]
}

export interface RecommendItem {
  card: Sake
  score: number
  reasons: string[]
}

export interface RecommendResult {
  logId: number | null
  flow: string
  title: string
  summary: string
  relaxed: boolean
  items: RecommendItem[]
}

export interface ModeOption {
  token: string
  label: string
  description: string
}

export interface PinResult {
  ok: boolean
  locked: boolean
  remainingSeconds: number
  attemptsLeft: number
  options: ModeOption[]
}

// ---- 관리자

export interface Tag {
  id: number
  name: string
  grp: TagGroup
  visible: boolean
  sortOrder: number
  active: boolean
  usage: number
}

export interface AdminProduct {
  id: number
  slug: string
  name: string
  nameJa: string | null
  brewery: string | null
  type: string | null
  region: string | null
  dinePrice: number | null
  retailPrice: number | null
  stock: number
  status: SaleStatus
  restockDate: string | null
  view: SaleStatus
  viewLabel: string
  missing: string[]
  hasTaste: boolean
  photo: string | null
  giftBox: boolean
  staffPick: boolean
}

export interface ProductForm {
  name: string
  nameJa: string | null
  breweryId: number | null
  regionId: number | null
  typeId: number | null
  importerId: number | null
  riceId: number | null
  polishingRatio: number | null
  abv: number | null
  volumeMl: number | null
  smv: number | null
  acidity: number | null
  tagline: string | null
  description: string | null
  tastingNote: string | null
  tastingKeywords: string[]
  foodPairing: string[]
  serveTemps: string[]
  taste: number[] | null
  tagIds: number[]
  dinePrice: number | null
  retailPrice: number | null
  stock: number | null
  status: SaleStatus
  restockDate: string | null
  giftBox: boolean
  staffPick: boolean
}

export interface PhotoView {
  id: number
  url: string
  main: boolean
}

export interface ProductDetailAdmin {
  id: number
  slug: string
  form: ProductForm
  photos: PhotoView[]
  view: SaleStatus
  missing: string[]
}

export interface BulkItem {
  id: number
  dinePrice: number | null
  retailPrice: number | null
  status: SaleStatus
  restockDate: string | null
  stockDelta: number | null
  reason: StockReason | null
  saleMode: PriceMode | null
}

export type MasterKind = 'region' | 'type' | 'importer' | 'brewery' | 'rice'

export interface MasterItem {
  id: number
  name: string
  nameJa: string | null
  province: string | null
  regionId: number | null
  regionName: string | null
  sortOrder: number
  active: boolean
  usage: number
}

export interface Bucket {
  label: string
  revenue: number
  qty: number
}

/** 판매 집계 한 줄 (상품별) */
export interface Sale {
  id: number
  name: string
  type: string | null
  qty: number
  revenue: number
  share: number
}

export interface Dashboard {
  range: Range
  periodLabel: string
  compareLabel: string
  revenue: number
  revenuePrev: number
  qty: number
  qtyPrev: number
  lowStockCount: number
  soldOutCount: number
  missingTasteCount: number
  lowStockThreshold: number
  trend: Bucket[]
  lowStock: { id: number; name: string; stock: number }[]
  top: Sale[]
}

export interface SalesReport {
  range: Range
  periodLabel: string
  compareLabel: string
  revenue: number
  revenuePrev: number
  qty: number
  qtyPrev: number
  avgPrice: number
  topName: string | null
  rows: Sale[]
  types: { type: string; revenue: number; share: number }[]
}

export type Range = 'day' | 'week' | 'month'

export interface QrItem {
  sakeId: number
  name: string
  nameJa: string | null
  status: string
  code: string | null
  path: string | null
}

export interface HistoryEntry {
  id: number
  at: string
  device: string
  sakeId: number | null
  sakeName: string | null
  field: string
  before: string | null
  after: string | null
}

export interface TasteRow {
  sakeId: number
  name: string
  type: string | null
  status: string
  taste: number[] | null
}

export interface ImportResult {
  created: number
  updated: number
  failed: number
  messages: { line: number; name: string | null; message: string }[]
}

export interface DeleteResult {
  deleted: boolean
  hidden: boolean
  message: string
}
