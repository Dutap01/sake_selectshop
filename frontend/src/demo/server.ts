/**
 * 시연 모드(VITE_DEMO=1) 전용 — 백엔드 없이 /api 를 브라우저 안에서 답한다.
 * 계산은 backend 서비스(ProductQueryService · RecommendService · SalesService …)를 그대로 옮긴 것이다.
 * 백엔드 규칙을 바꾸면 이 파일도 같이 맞춘다.
 */
import config from '../../../backend/src/main/resources/recommend.json' // 백엔드와 같은 추천 설정 파일
import {
  getDb, nextId, saveDb,
  type DB, type Grp, type Mode, type Reason, type SakeT, type Status,
} from './db'

// ---------------------------------------------------------------- 공통

export class DemoError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}
const bad = (m: string) => new DemoError(400, m)
const notFound = (m: string) => new DemoError(404, m)

export interface DemoRequest {
  method: string
  path: string
  body?: unknown
  form?: FormData
  token: string | null
  device: 'kiosk' | 'phone'
}

const ADMIN = '관리자'
const SYSTEM = '시스템'
const SESSION_KEY = 'sake-demo-admin'

const cmp = (a: string | null | undefined, b: string | null | undefined) => {
  const x = a ?? ''
  const y = b ?? ''
  return x < y ? -1 : x > y ? 1 : 0
}
const hasText = (s: unknown): s is string => typeof s === 'string' && s.trim() !== ''
const trimOrNull = (s: string | null | undefined) => (hasText(s) ? s.trim() : null)
const won = (v: number | null | undefined) => (v == null ? null : v.toLocaleString('en-US') + '원')
const numText = (d: number) => (Number.isInteger(d) ? String(d) : String(d))

// ---------------------------------------------------------------- 추천 설정 (recommend.json)

interface Style { key: string; label: string; vector: number[] }
interface PriceBand { key: string; label: string; min: number; max: number | null }
interface Option {
  key: string; label: string; desc?: string | null; profile?: string | null; tags?: string[] | null
  vector?: number[] | null; style?: string | null; axis?: { index: number; value: number } | null
  axisWeight?: { index: number; weight: number } | null; giftBox?: boolean | null
}
interface Question { key: string; title: string; summary?: boolean; type?: string | null; options: Option[] }
interface Flow {
  key: string; title: string; label: string; description: string
  tasteWeight?: number | null; tagWeight?: number | null; questions: Question[]
}
interface Scoring {
  tasteWeight: number; tagWeight: number; noTagScore: number
  bonus: { staffPick: number; beginnerTag: number; enthusiastLimited: number }
  beginnerTag: string; limitedTags: string[]; maxPerBrewery: number
  wideThreshold: number; wideCount: number; narrowCount: number; budgetRelax: number
  tasteCheckThreshold: number; minTasteSimilarity: number
}
const root = config as unknown as { axes: string[]; styles: Style[]; priceBands: PriceBand[]; scoring: Scoring; flows: Flow[] }

const bandContains = (b: PriceBand, p: number) => p >= b.min && (b.max == null || p <= b.max)
const band = (key: string) => root.priceBands.find((b) => b.key === key)
const styleOf = (key: string) => root.styles.find((s) => s.key === key)

function classify(taste: number[] | null): Style | null {
  if (!taste) return null
  let best: Style | null = null
  let bestDist = Number.MAX_VALUE
  for (const s of root.styles) {
    let dist = 0
    for (let i = 0; i < 6; i++) dist += Math.abs(s.vector[i] - taste[i])
    if (dist < bestDist) {
      bestDist = dist
      best = s
    }
  }
  return best
}

const ONES = [1, 1, 1, 1, 1, 1]
function similarity(target: number[], weights: number[], taste: number[] | null, fallback: number): number {
  if (!taste) return fallback
  let sumW = 0
  let sum = 0
  for (let i = 0; i < 6; i++) {
    sumW += weights[i]
    sum += weights[i] * Math.abs(target[i] - taste[i])
  }
  return sumW <= 0 ? fallback : 1 - sum / (4 * sumW)
}

// ---------------------------------------------------------------- 설정 (SettingService)

const DEFAULTS: Record<string, string> = {
  'mode.kiosk_default': 'DINE',
  'mode.phone_default': 'RETAIL',
  'mode.gift_price': 'CURRENT',
  'display.soldout': 'DIM',
  'display.smv': 'COLLAPSE',
  'display.photo_bg': '#F3EEE6',
  'stock.low_threshold': '3',
  'kiosk.idle_reset': 'false',
  'kiosk.idle_seconds': '90',
  'qr.table_enabled': 'true',
  'store.name': '사케 셀렉트',
  'home.label': 'SAKE SELECTION',
  'home.title': '오늘의 한 잔을\n함께 찾아 드립니다',
  'home.subtitle': '취향과 음식, 선물에 맞춰 사케를 골라 보세요.',
}
const RULES: Record<string, RegExp> = {
  'mode.kiosk_default': /^(DINE|RETAIL)$/,
  'mode.phone_default': /^(DINE|RETAIL)$/,
  'mode.gift_price': /^(CURRENT|RETAIL)$/,
  'display.soldout': /^(DIM|HIDE)$/,
  'display.smv': /^(SHOW|COLLAPSE|HIDE)$/,
  'display.photo_bg': /^(#F3EEE6|#FFFFFF|#D9C7AE|#8A6A4A)$/,
  'stock.low_threshold': /^\d{1,3}$/,
  'kiosk.idle_reset': /^(true|false)$/,
  'kiosk.idle_seconds': /^([3-9]\d|[1-5]\d\d|600)$/,
  'qr.table_enabled': /^(true|false)$/,
  'store.name': /^[\s\S]{1,40}$/,
  'home.label': /^[\s\S]{0,40}$/,
  'home.title': /^[\s\S]{1,80}$/,
  'home.subtitle': /^[\s\S]{0,120}$/,
}

function setting(db: DB, key: string): string {
  return db.setting.find((s) => s.key === key)?.value ?? DEFAULTS[key]
}
function settingInt(db: DB, key: string): number {
  const n = parseInt(setting(db, key).trim(), 10)
  return Number.isNaN(n) ? parseInt(DEFAULTS[key], 10) : n
}
function putSetting(db: DB, key: string, value: string) {
  const s = db.setting.find((x) => x.key === key)
  if (s) s.value = value
  else db.setting.push({ key, value })
}
function editableSettings(db: DB): Record<string, string> {
  const out: Record<string, string> = {}
  for (const k of Object.keys(DEFAULTS)) out[k] = setting(db, k)
  return out
}

// ---------------------------------------------------------------- 모드 (ModeService)

const tokenOf = (db: DB, m: Mode) => setting(db, 'mode.token.' + m)
function fromToken(db: DB, token: string | null): Mode | null {
  if (!hasText(token)) return null
  return (['DINE', 'RETAIL'] as Mode[]).find((m) => token === tokenOf(db, m)) ?? null
}
const defaultMode = (db: DB, kiosk: boolean): Mode => {
  const v = setting(db, kiosk ? 'mode.kiosk_default' : 'mode.phone_default')
  return v === 'DINE' || v === 'RETAIL' ? v : kiosk ? 'DINE' : 'RETAIL'
}
const resolveMode = (db: DB, req: DemoRequest): Mode => fromToken(db, req.token) ?? defaultMode(db, req.device === 'kiosk')
function modeView(m: Mode) {
  return m === 'DINE'
    ? { label: '매장 식사', footer: '표시 가격은 매장에서 식사와 함께 즐기실 때의 가격입니다.' }
    : { label: '병 구매 · 테이크아웃', footer: '표시 가격은 병으로 구매해 가져가실 때의 가격입니다.' }
}
const ALPHABET = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
function randomCode(len: number): string {
  const buf = new Uint32Array(len)
  crypto.getRandomValues(buf)
  return Array.from(buf, (n) => ALPHABET[n % ALPHABET.length]).join('')
}

// ---------------------------------------------------------------- 상품 한 줄 (CatalogService · SakeRow)

type View = 'ON_SALE' | 'SOLD_OUT' | 'RESTOCK_SOON' | 'SEASON_END' | 'HIDDEN'
interface TagRef { id: number; name: string; grp: Grp; visible: boolean }
interface Row {
  s: SakeT
  breweryName: string | null; breweryActive: boolean
  regionName: string | null; regionActive: boolean
  typeName: string | null; typeOrder: number; typeActive: boolean
  importerName: string | null; riceName: string | null
  taste: number[] | null; tags: TagRef[]; photos: string[]
  view: View
}

function viewOf(status: Status, stock: number): View {
  if (status === 'ON_SALE') return stock <= 0 ? 'SOLD_OUT' : 'ON_SALE'
  return status
}
const listed = (v: View, hideSoldOut: boolean) =>
  v === 'ON_SALE' || v === 'RESTOCK_SOON' ? true : v === 'SOLD_OUT' ? !hideSoldOut : false
const listOrder = (v: View) => (v === 'SOLD_OUT' ? 1 : 0)
const viewLabel = (v: View) =>
  ({ ON_SALE: '판매중', SOLD_OUT: 'SOLD OUT', RESTOCK_SOON: '재입고 예정', SEASON_END: '시즌 종료', HIDDEN: '비노출' })[v]
const statusLabel = (s: Status) => viewLabel(s)
const priceOf = (r: Row, m: Mode) => (m === 'DINE' ? r.s.dine_price : r.s.retail_price)
const tagNames = (r: Row) => new Set(r.tags.map((t) => t.name))
const recommendable = (r: Row, m: Mode) => r.view === 'ON_SALE' && r.s.stock > 0 && priceOf(r, m) != null

function tasteOf(db: DB, id: number): number[] | null {
  const t = db.sake_taste.find((x) => x.sake_id === id)
  return t ? [t.sweet, t.dry, t.acid, t.umami, t.body, t.aroma].map(Number) : null
}

function loadAll(db: DB): Row[] {
  const byId = <T extends { id: number }>(rows: T[], id: number | null) => (id == null ? undefined : rows.find((x) => x.id === id))
  const activeTags = [...db.tag].filter((t) => t.active).sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)
  return [...db.sake].sort((a, b) => a.id - b.id).map((s) => {
    const br = byId(db.brewery, s.brewery_id)
    const rg = byId(db.region, s.region_id)
    const ty = byId(db.sake_type, s.type_id)
    const own = new Set(db.sake_tag.filter((x) => x.sake_id === s.id).map((x) => x.tag_id))
    const photos = db.sake_photo.filter((p) => p.sake_id === s.id)
      .sort((a, b) => Number(b.is_main) - Number(a.is_main) || a.sort_order - b.sort_order || a.id - b.id)
      .map((p) => p.file_name)
    return {
      s,
      breweryName: br?.name ?? null, breweryActive: br?.active ?? false,
      regionName: rg?.name ?? null, regionActive: rg?.active ?? false,
      typeName: ty?.name ?? null, typeOrder: ty?.sort_order ?? 999, typeActive: ty?.active ?? false,
      importerName: byId(db.importer, s.importer_id)?.name ?? null,
      riceName: byId(db.rice, s.rice_id)?.name ?? null,
      taste: tasteOf(db, s.id),
      tags: activeTags.filter((t) => own.has(t.id)).map((t) => ({ id: t.id, name: t.name, grp: t.grp, visible: t.visible })),
      photos,
      view: viewOf(s.status, s.stock),
    }
  })
}

/** 시드 사진은 public/demo-photos/ 에, 시연 중 올린 사진은 data: 주소로 DB 에 */
const photoUrl = (file: string | null) => (file == null ? null : file.startsWith('data:') ? file : '/demo-photos/' + file)

function mdDate(iso: string) {
  const [, m, d] = iso.split('-').map(Number)
  return `${m}/${d}`
}

function card(r: Row, mode: Mode) {
  let badge: string | null = null
  const names = tagNames(r)
  if (r.view === 'SOLD_OUT') badge = 'SOLD OUT'
  else if (r.view === 'RESTOCK_SOON') badge = r.s.restock_date == null ? '재입고 예정' : '재입고 예정 ' + mdDate(r.s.restock_date)
  else if (names.has('계절 한정')) badge = '계절 한정'
  else if (names.has('한정')) badge = '한정'
  return {
    id: r.s.id, slug: r.s.slug, name: r.s.name, nameJa: r.s.name_ja, brewery: r.breweryName, region: r.regionName,
    type: r.typeName, price: priceOf(r, mode), volumeMl: r.s.volume_ml, state: r.view, restockDate: r.s.restock_date,
    badge, photo: photoUrl(r.photos[0] ?? null), tagline: r.s.tagline,
  }
}

// ---------------------------------------------------------------- 목록 · 상세 (ProductQueryService)

interface ListQuery {
  tab: string; f: string | null; q: string | null; taste: Map<number, number>
  region: Set<number>; type: Set<number>; brewery: Set<number>; price: Set<string>; limit: Set<number>
}

function parseQuery(sp: URLSearchParams): ListQuery {
  const ids = (s: string | null) => new Set((s ?? '').split(',').map((x) => x.trim()).filter((x) => /^\d+$/.test(x)).map(Number))
  const strings = (s: string | null) => new Set((s ?? '').split(',').map((x) => x.trim()).filter(Boolean))
  const taste = new Map<number, number>()
  for (const part of (sp.get('taste') ?? '').split(',')) {
    const kv = part.split(':')
    if (kv.length !== 2) continue
    const axis = Number(kv[0].trim())
    const level = Number(kv[1].trim())
    if (Number.isInteger(axis) && Number.isInteger(level) && axis >= 1 && axis <= 6 && level >= 1 && level <= 5) taste.set(axis - 1, level)
  }
  return {
    tab: hasText(sp.get('tab')) ? sp.get('tab')! : 'all', f: sp.get('f'), q: sp.get('q'), taste,
    region: ids(sp.get('region')), type: ids(sp.get('type')), brewery: ids(sp.get('brewery')),
    price: strings(sp.get('price')), limit: ids(sp.get('limit')),
  }
}

function matchTab(r: Row, tab: string, f: string | null): boolean {
  const chip = hasText(f)
  switch (tab) {
    case 'region': return !chip || f === String(r.s.region_id)
    case 'brewery': return !chip || f === String(r.s.brewery_id)
    case 'type': return !chip || f === String(r.s.type_id)
    case 'limit': return chip ? r.tags.some((t) => f === String(t.id)) : r.tags.some((t) => t.grp === 'SEASON')
    default: return !chip || classify(r.taste)?.key === f
  }
}

function match(r: Row, q: ListQuery, mode: Mode, skip: string | null): boolean {
  if (skip !== 'tab' && !matchTab(r, q.tab, q.f)) return false
  if (hasText(q.q)) {
    const needle = q.q.trim().toLowerCase()
    const has = (s: string | null) => s != null && s.toLowerCase().includes(needle)
    if (!(has(r.s.name) || has(r.s.name_ja) || has(r.breweryName))) return false
  }
  for (const [axis, level] of q.taste) {
    if ('taste:' + axis === skip) continue
    if (r.taste == null || Math.abs(r.taste[axis] - level) > 1.0) return false
  }
  if (skip !== 'region' && q.region.size && !q.region.has(r.s.region_id ?? -1)) return false
  if (skip !== 'type' && q.type.size && !q.type.has(r.s.type_id ?? -1)) return false
  if (skip !== 'brewery' && q.brewery.size && !q.brewery.has(r.s.brewery_id ?? -1)) return false
  if (skip !== 'price' && q.price.size) {
    const p = priceOf(r, mode)
    if (p == null || ![...q.price].some((k) => { const b = band(k); return b != null && bandContains(b, p) })) return false
  }
  if (skip !== 'limit' && q.limit.size && !r.tags.some((t) => q.limit.has(t.id))) return false
  return true
}

function facet(rows: Row[], q: ListQuery, mode: Mode, cat: string, key: (r: Row) => number | null,
  label: (r: Row) => string | null, selected: Set<number>) {
  const labels = new Map<number, string>()
  const counts = new Map<number, number>()
  for (const r of rows) {
    const k = key(r)
    if (k == null) continue
    labels.set(k, label(r) ?? '')
    if (match(r, q, mode, cat)) counts.set(k, (counts.get(k) ?? 0) + 1)
  }
  return [...labels].map(([k, l]) => ({ key: String(k), label: l, count: counts.get(k) ?? 0, selected: selected.has(k) }))
    .filter((x) => x.count > 0 || x.selected)
    .sort((a, b) => cmp(a.label, b.label))
}

function listProducts(db: DB, q: ListQuery, mode: Mode) {
  const hideSoldOut = setting(db, 'display.soldout') === 'HIDE'
  const rows = loadAll(db).filter((r) => listed(r.view, hideSoldOut))
  const items = rows.filter((r) => match(r, q, mode, null)).sort((a, b) =>
    listOrder(a.view) - listOrder(b.view) || Number(!a.s.staff_pick) - Number(!b.s.staff_pick)
    || a.typeOrder - b.typeOrder || cmp(a.s.name, b.s.name))

  const price = root.priceBands.flatMap((b) => {
    const n = rows.filter((r) => { const p = priceOf(r, mode); return p != null && bandContains(b, p) && match(r, q, mode, 'price') }).length
    const sel = q.price.has(b.key)
    return n > 0 || sel ? [{ key: b.key, label: b.label, count: n, selected: sel }] : []
  })
  const limitLabels = new Map<number, string>()
  const limitCounts = new Map<number, number>()
  for (const r of rows) {
    const m = match(r, q, mode, 'limit')
    for (const t of r.tags) {
      if (t.grp !== 'SEASON' || !t.visible) continue
      limitLabels.set(t.id, t.name)
      if (m) limitCounts.set(t.id, (limitCounts.get(t.id) ?? 0) + 1)
    }
  }
  const limit = [...limitLabels].map(([k, l]) => ({ key: String(k), label: l, count: limitCounts.get(k) ?? 0, selected: q.limit.has(k) }))
    .filter((x) => x.count > 0 || x.selected)
  const taste: number[][] = []
  for (let axis = 0; axis < 6; axis++) {
    const counts = [0, 0, 0, 0, 0]
    for (const r of rows) {
      if (r.taste == null || !match(r, q, mode, 'taste:' + axis)) continue
      for (let level = 1; level <= 5; level++) if (Math.abs(r.taste[axis] - level) <= 1.0) counts[level - 1]++
    }
    taste.push(counts)
  }
  return {
    items: items.map((r) => card(r, mode)),
    total: items.length,
    facets: {
      price,
      region: facet(rows, q, mode, 'region', (r) => (r.regionActive ? r.s.region_id : null), (r) => r.regionName, q.region),
      type: facet(rows, q, mode, 'type', (r) => (r.typeActive ? r.s.type_id : null), (r) => r.typeName, q.type),
      brewery: facet(rows, q, mode, 'brewery', (r) => (r.breweryActive ? r.s.brewery_id : null), (r) => r.breweryName, q.brewery),
      limit,
      taste,
    },
    tabChips: tabChips(rows, q.tab),
  }
}

function tabChips(rows: Row[], tab: string) {
  const labels = new Map<string, string>()
  const counts = new Map<string, number>()
  const orders = new Map<string, number>()
  const add = (k: string, l: string | null) => {
    labels.set(k, l ?? '')
    counts.set(k, (counts.get(k) ?? 0) + 1)
  }
  for (const r of rows) {
    switch (tab) {
      case 'region': if (r.regionActive && r.s.region_id != null) add(String(r.s.region_id), r.regionName); break
      case 'brewery': if (r.breweryActive && r.s.brewery_id != null) add(String(r.s.brewery_id), r.breweryName); break
      case 'type':
        if (r.typeActive && r.s.type_id != null) {
          add(String(r.s.type_id), r.typeName)
          orders.set(String(r.s.type_id), r.typeOrder)
        }
        break
      case 'limit': r.tags.filter((t) => t.grp === 'SEASON' && t.visible).forEach((t) => add(String(t.id), t.name)); break
      default: { const s = classify(r.taste); if (s) add(s.key, s.label) }
    }
  }
  const chips = [...labels].map(([key, label]) => ({ key, label, count: counts.get(key)! }))
  if (!['region', 'brewery', 'type', 'limit'].includes(tab)) {
    const order = root.styles.map((s) => s.key)
    chips.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key))
  } else if (tab === 'type') {
    chips.sort((a, b) => (orders.get(a.key) ?? 999) - (orders.get(b.key) ?? 999))
  } else if (tab !== 'limit') {
    chips.sort((a, b) => cmp(a.label, b.label))
  }
  return chips
}

function similar(db: DB, base: Row, mode: Mode, n: number) {
  const baseTags = new Set(base.tags.map((t) => t.id))
  return loadAll(db)
    .filter((r) => r.s.id !== base.s.id && r.view === 'ON_SALE' && r.s.stock > 0)
    .map((r) => {
      const sim = base.taste == null ? 0.5 : similarity(base.taste, ONES, r.taste, 0.5)
      const common = r.tags.filter((t) => baseTags.has(t.id)).length
      const tag = baseTags.size === 0 ? 0.5 : common / baseTags.size
      return { r, v: 0.6 * sim + 0.4 * tag }
    })
    .sort((a, b) => b.v - a.v)
    .slice(0, n)
    .map((x) => card(x.r, mode))
}

function detail(db: DB, r: Row, mode: Mode) {
  const v = r.view
  const photos = r.photos.map((p) => photoUrl(p)!)
  const empty = {
    tagline: null, brewery: null, region: null, type: null, price: null, volumeMl: null, restockDate: null, badge: null,
    taste: null, tastingNote: null, tastingKeywords: [], foods: [], serveTemps: [], info: [],
    smv: null, acidity: null, smvDisplay: null, story: null,
  }
  if (v === 'HIDDEN') {
    return { ...empty, state: v, message: '현재 안내하지 않는 상품입니다.', id: null, slug: r.s.slug, name: null, nameJa: null, photos: [], similar: [] }
  }
  const sim = similar(db, r, mode, 4)
  if (v === 'SEASON_END') {
    return {
      ...empty, state: v, message: '이번 시즌 판매가 끝났습니다.', id: r.s.id, slug: r.s.slug, name: r.s.name, nameJa: r.s.name_ja,
      tagline: r.s.tagline, brewery: r.breweryName, region: r.regionName, type: r.typeName, volumeMl: r.s.volume_ml, photos, similar: sim,
    }
  }
  const smvDisplay = setting(db, 'display.smv')
  const showSmv = smvDisplay !== 'HIDE'
  const message = v === 'SOLD_OUT' ? '지금은 SOLD OUT 된 사케입니다. 비슷한 사케를 함께 안내해 드려요.'
    : v === 'RESTOCK_SOON' ? '곧 다시 들어올 예정입니다.' : null
  const info: { label: string; value: string }[] = []
  const add = (label: string, value: string | null) => { if (hasText(value)) info.push({ label, value }) }
  add('양조장', r.breweryName)
  add('지역', r.regionName)
  add('종류', r.typeName)
  add('사용쌀', r.riceName)
  add('정미율', r.s.polishing_ratio == null ? null : numText(r.s.polishing_ratio) + '%')
  add('알코올 도수', r.s.abv == null ? null : numText(r.s.abv) + '%')
  add('용량', r.s.volume_ml == null ? null : r.s.volume_ml + 'ml')
  add('수입사', r.importerName)
  return {
    state: v, message, id: r.s.id, slug: r.s.slug, name: r.s.name, nameJa: r.s.name_ja, tagline: r.s.tagline,
    brewery: r.breweryName, region: r.regionName, type: r.typeName,
    price: priceOf(r, mode), volumeMl: r.s.volume_ml, restockDate: r.s.restock_date, badge: card(r, mode).badge, photos,
    taste: r.taste, tastingNote: r.s.tasting_note, tastingKeywords: r.s.tasting_keywords, foods: r.s.food_pairing,
    serveTemps: r.s.serve_temps, info, smv: showSmv ? r.s.smv : null, acidity: showSmv ? r.s.acidity : null, smvDisplay,
    story: r.s.description, similar: sim,
  }
}

// ---------------------------------------------------------------- 추천 (RecommendService)

const optionsOf = (q: Question): Option[] =>
  q.type === 'budget' ? root.priceBands.map((b) => ({ key: b.key, label: b.label, desc: null })) : q.options

function flows() {
  return root.flows.map((f) => ({
    key: f.key, title: f.title, label: f.label, description: f.description,
    questions: f.questions.map((q) => ({
      key: q.key, title: q.title, options: optionsOf(q).map((o) => ({ key: o.key, label: o.label, desc: o.desc ?? null })),
    })),
  }))
}

interface Criteria {
  target: number[]; weights: number[]; styleGiven: boolean; tags: string[]
  budget: PriceBand | null; giftBox: boolean; profile: string | null
}
interface Scored { row: Row; score: number; similarity: number; matched: number }

function criteria(flow: Flow, answers: Record<string, string>): Criteria {
  let target = [3, 3, 3, 3, 3, 3]
  let weights = [0, 0, 0, 0, 0, 0]
  let styleGiven = false
  const tags: string[] = []
  let budget: PriceBand | null = null
  let giftBox = false
  let profile: string | null = null
  const chosen: Option[] = []
  for (const q of flow.questions) {
    const a = answers[q.key]
    if (a == null || a === 'skip') continue
    if (q.type === 'budget') {
      budget = band(a) ?? null
      continue
    }
    const o = q.options.find((x) => x.key === a)
    if (o) chosen.push(o)
  }
  for (const o of chosen) {
    const v = o.style ? styleOf(o.style)?.vector ?? null : o.vector ?? null
    if (v) {
      target = [...v]
      weights = [...ONES]
      styleGiven = true
    }
  }
  for (const o of chosen) {
    if (o.axis) {
      target[o.axis.index] = o.axis.value
      weights[o.axis.index] = 1
      styleGiven = true
    }
    if (o.axisWeight) weights[o.axisWeight.index] = o.axisWeight.weight
    for (const t of o.tags ?? []) if (!tags.includes(t)) tags.push(t)
    if (o.giftBox) giftBox = true
    if (o.profile) profile = o.profile
  }
  return { target, weights, styleGiven, tags, budget, giftBox, profile }
}

function score(flow: Flow, c: Criteria, r: Row, useStyle: boolean): Scored {
  const s = root.scoring
  const tw = flow.tasteWeight ?? s.tasteWeight
  const gw = flow.tagWeight ?? s.tagWeight
  const sim = similarity(c.target, useStyle ? c.weights : [0, 0, 0, 0, 0, 0], r.taste, 0.5)
  const simForReason = similarity(c.target, c.weights, r.taste, 0.5)
  const names = tagNames(r)
  let matched = 0
  for (const req of c.tags) if (req.split('|').some((alt) => names.has(alt.trim()))) matched++
  const tagScore = c.tags.length === 0 ? s.noTagScore : matched / c.tags.length
  let bonus = 0
  if (r.s.staff_pick) bonus += s.bonus.staffPick
  if (c.profile === 'beginner' && names.has(s.beginnerTag)) bonus += s.bonus.beginnerTag
  if (c.profile === 'enthusiast' && s.limitedTags.some((t) => names.has(t))) bonus += s.bonus.enthusiastLimited
  return { row: r, score: tw * sim + gw * tagScore + bonus, similarity: simForReason, matched }
}

const bandKeyOf = (p: number | null) => (p == null ? null : root.priceBands.find((b) => bandContains(b, p))?.key ?? null)

function diversify(sorted: Scored[], mode: Mode): Scored[] {
  const s = root.scoring
  if (!sorted.length) return []
  const count = sorted[0].score >= s.wideThreshold ? s.wideCount : s.narrowCount
  const picked: Scored[] = []
  const perBrewery = new Map<number, number>()
  for (const x of sorted) {
    if (picked.length >= count) break
    const br = x.row.s.brewery_id
    if (br != null && (perBrewery.get(br) ?? 0) >= s.maxPerBrewery) continue
    picked.push(x)
    if (br != null) perBrewery.set(br, (perBrewery.get(br) ?? 0) + 1)
  }
  if (picked.length >= 2) {
    const bands = new Set(picked.map((x) => bandKeyOf(priceOf(x.row, mode))))
    if (bands.size === 1) {
      const only = [...bands][0]
      const last = picked[picked.length - 1]
      for (const x of sorted) {
        if (picked.includes(x) || bandKeyOf(priceOf(x.row, mode)) === only) continue
        const br = x.row.s.brewery_id
        const used = br == null ? 0 : (perBrewery.get(br) ?? 0) - (br === last.row.s.brewery_id ? 1 : 0)
        if (br != null && used >= s.maxPerBrewery) continue
        picked[picked.length - 1] = x
        break
      }
    }
  }
  return picked
}

function select(flow: Flow, c: Criteria, pool: Row[], mode: Mode, level: number): Scored[] {
  const s = root.scoring
  const useStyle = level < 2
  let b = c.budget
  if (b && level >= 1) {
    b = { ...b, min: Math.floor(b.min * (1 - s.budgetRelax)), max: b.max == null ? null : Math.ceil(b.max * (1 + s.budgetRelax)) }
  }
  if (level === 3) b = null
  const scored = pool
    .filter((r) => { if (!b) return true; const p = priceOf(r, mode); return p != null && bandContains(b, p) })
    .map((r) => score(flow, c, r, useStyle))
    .filter((x) => !useStyle || !c.styleGiven || x.similarity >= s.minTasteSimilarity)
    .sort(level === 3
      ? (x, y) => Number(!x.row.s.staff_pick) - Number(!y.row.s.staff_pick) || y.score - x.score
      : (x, y) => y.score - x.score || Number(!x.row.s.staff_pick) - Number(!y.row.s.staff_pick) || x.row.s.id - y.row.s.id)
  return diversify(scored, mode)
}

function recommend(db: DB, req: DemoRequest) {
  const body = (req.body ?? {}) as { flow?: string; answers?: Record<string, string> }
  if (!body.flow) throw bad('추천 유형이 없습니다.')
  const flow = root.flows.find((f) => f.key === body.flow)
  if (!flow) throw bad('알 수 없는 추천 유형입니다.')
  let mode = resolveMode(db, req)
  if (flow.key === 'gift' && setting(db, 'mode.gift_price') === 'RETAIL') mode = 'RETAIL'
  const answers = body.answers ?? {}
  const c = criteria(flow, answers)
  const pool = loadAll(db).filter((r) => recommendable(r, mode)).filter((r) => !c.giftBox || r.s.gift_box)
  const need = Math.min(root.scoring.narrowCount, pool.length)
  let picked: Scored[] = []
  let relaxed = true
  for (let level = 0; level <= 3; level++) {
    picked = select(flow, c, pool, mode, level)
    if (picked.length >= need) {
      relaxed = level > 0
      break
    }
  }
  const food = flow.key === 'food'
  const items = picked.map((x) => {
    const reasons: string[] = []
    if (c.styleGiven && x.similarity >= root.scoring.tasteCheckThreshold) reasons.push('맛')
    const p = priceOf(x.row, mode)
    if (c.budget && p != null && bandContains(c.budget, p)) reasons.push('예산')
    if (food && x.matched > 0) reasons.push('페어링')
    return { card: card(x.row, mode), score: Math.round(x.score * 1000) / 1000, reasons }
  })
  const parts: string[] = []
  for (const q of flow.questions) {
    const a = answers[q.key]
    if (!q.summary || a == null || a === 'skip') continue
    const o = optionsOf(q).find((x) => x.key === a)
    if (o) parts.push(o.label)
  }
  db.demo.recoLogId += 1
  return {
    logId: db.demo.recoLogId, flow: flow.key, title: flow.title,
    summary: parts.length ? parts.join(' · ') : '추천 조건 없이 고른 사케',
    relaxed: relaxed && items.length > 0, items,
  }
}

// ---------------------------------------------------------------- 직원 PIN (StaffService)

let pinFails = 0
let pinLockedUntil = 0

function verifyPin(db: DB, pin: unknown) {
  const now = Date.now()
  if (pinLockedUntil > now) {
    return { ok: false, locked: true, remainingSeconds: Math.floor((pinLockedUntil - now) / 1000) + 1, attemptsLeft: 0, options: [] }
  }
  if (pinLockedUntil) {
    pinLockedUntil = 0
    pinFails = 0
  }
  const ok = typeof pin === 'string' && /^\d{4}$/.test(pin) && pin === db.demo.pin
  if (ok) {
    pinFails = 0
    return {
      ok: true, locked: false, remainingSeconds: 0, attemptsLeft: 5, options: [
        { token: tokenOf(db, 'DINE'), label: '매장 식사', description: '매장에서 식사와 함께 드실 때의 가격' },
        { token: tokenOf(db, 'RETAIL'), label: '병 구매 · 테이크아웃', description: '병으로 구매해 가져가실 때의 가격' },
      ],
    }
  }
  pinFails += 1
  if (pinFails >= 5) {
    pinFails = 0
    pinLockedUntil = now + 60_000
    return { ok: false, locked: true, remainingSeconds: 60, attemptsLeft: 0, options: [] }
  }
  return { ok: false, locked: false, remainingSeconds: 0, attemptsLeft: 5 - pinFails, options: [] }
}

// ---------------------------------------------------------------- 변경 이력 · 재고 (ChangeLogService · StockService)

function log(db: DB, device: string, sakeId: number | null, field: string, before: unknown, after: unknown) {
  const b = before == null ? null : String(before)
  const a = after == null ? null : String(after)
  if (b === a) return
  db.change_log.push({
    id: nextId(db.change_log), created_at: new Date().toISOString(), device, sake_id: sakeId, field, before_value: b, after_value: a,
  })
}

const reasonLabel = (r: Reason) => ({ SALE: '판매', RESTOCK: '입고', DAMAGE: '파손', TASTING: '시음', ADJUST: '조정' })[r]

function moveStock(db: DB, sakeId: number, delta: number, reason: Reason, saleMode: Mode | null, device: string) {
  const s = db.sake.find((x) => x.id === sakeId)
  if (!s) throw notFound('상품을 찾을 수 없습니다.')
  const before = s.stock
  if (delta === 0) return
  const after = before + delta
  if (after < 0) throw bad('재고가 0병보다 적어질 수 없습니다.')
  let unitPrice: number | null = null
  let mode: Mode | null = null
  if (reason === 'SALE') {
    mode = saleMode ?? 'DINE'
    unitPrice = mode === 'DINE' ? s.dine_price ?? s.retail_price : s.retail_price ?? s.dine_price
  }
  db.stock_movement.push({
    id: nextId(db.stock_movement), sake_id: sakeId, delta, reason, unit_price: unitPrice, price_mode: mode, device,
    created_at: new Date().toISOString(),
  })
  s.stock = after
  log(db, device, sakeId, '재고 (' + reasonLabel(reason) + ')', before + '병', after + '병')
  if (s.status === 'ON_SALE') {
    if (before > 0 && after <= 0) log(db, SYSTEM, sakeId, '고객 노출 상태', '판매중', 'SOLD OUT')
    if (before <= 0 && after > 0) log(db, SYSTEM, sakeId, '고객 노출 상태', 'SOLD OUT', '판매중')
  }
}

function history(db: DB, days: number, q: string | null) {
  const from = Date.now() - Math.max(1, Math.min(days, 90)) * 86_400_000
  const needle = hasText(q) ? q.trim().toLowerCase() : null
  const nameOf = (id: number | null) => (id == null ? null : db.sake.find((s) => s.id === id)?.name ?? null)
  return db.change_log
    .filter((l) => Date.parse(l.created_at) >= from)
    .map((l) => ({
      id: l.id, at: l.created_at, device: l.device, sakeId: l.sake_id, sakeName: nameOf(l.sake_id), field: l.field,
      before: l.before_value, after: l.after_value,
    }))
    .filter((e) => !needle || (e.sakeName ?? '').toLowerCase().includes(needle) || e.field.toLowerCase().includes(needle))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || b.id - a.id)
    .slice(0, 2000)
}

// ---------------------------------------------------------------- 판매 집계 (SalesService) — 한국 시간 기준

type Range = 'DAY' | 'WEEK' | 'MONTH'
const KST = 9 * 3_600_000
/** 한국 날짜 (UTC 자정 = 그 날짜로 쓰는 Date) */
function kstToday(): Date {
  const t = new Date(Date.now() + KST)
  return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()))
}
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000)
const addMonths = (d: Date, n: number) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, d.getUTCDate()))
/** 그 한국 날짜 0시의 실제 시각(ms) */
const at = (d: Date) => d.getTime() - KST
const kst = (ms: number) => new Date(ms + KST)

function parseRange(s: string | null): Range {
  const v = (s ?? 'day').toUpperCase()
  if (v === 'DAY' || v === 'WEEK' || v === 'MONTH') return v
  throw bad('기간은 day · week · month 중 하나입니다.')
}

function period(range: Range, today: Date) {
  const m = (d: Date) => d.getUTCMonth() + 1
  const dd = (d: Date) => d.getUTCDate()
  if (range === 'DAY') {
    return { start: at(today), end: at(addDays(today, 1)), prevStart: at(addDays(today, -1)), prevEnd: at(today),
      label: `오늘 (${m(today)}월 ${dd(today)}일)`, compareLabel: '어제 대비' }
  }
  if (range === 'WEEK') {
    const dow = (today.getUTCDay() + 6) % 7 // 월 = 0
    const mon = addDays(today, -dow)
    const sun = addDays(mon, 6)
    return { start: at(mon), end: at(addDays(mon, 7)), prevStart: at(addDays(mon, -7)), prevEnd: at(mon),
      label: `이번 주 (${m(mon)}/${dd(mon)} ~ ${m(sun)}/${dd(sun)})`, compareLabel: '지난주 대비' }
  }
  const first = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1))
  return { start: at(first), end: at(addMonths(first, 1)), prevStart: at(addMonths(first, -1)), prevEnd: at(first),
    label: `${today.getUTCFullYear()}년 ${m(today)}월`, compareLabel: '지난달 대비' }
}

const sales = (db: DB, from: number, to: number) => db.stock_movement.filter((x) => {
  const t = Date.parse(x.created_at)
  return x.reason === 'SALE' && t >= from && t < to
})
const qtyOf = (x: { delta: number }) => -x.delta
const revOf = (x: { delta: number; unit_price: number | null }) => -x.delta * (x.unit_price ?? 0)

function totals(db: DB, from: number, to: number): [number, number] {
  const rows = sales(db, from, to)
  return [rows.reduce((a, x) => a + qtyOf(x), 0), rows.reduce((a, x) => a + revOf(x), 0)]
}

function trend(db: DB, range: Range, p: ReturnType<typeof period>) {
  const acc = new Map<number, [number, number]>()
  let from: number
  let to: number
  if (range === 'DAY') { from = 12; to = 23 } else if (range === 'WEEK') { from = 1; to = 7 } else {
    const first = kst(p.start)
    const len = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate()
    from = 1
    to = Math.floor((len - 1) / 7) + 1
  }
  for (const x of sales(db, p.start, p.end)) {
    const t = kst(Date.parse(x.created_at))
    const k = range === 'DAY' ? t.getUTCHours() : range === 'WEEK' ? ((t.getUTCDay() + 6) % 7) + 1 : Math.floor((t.getUTCDate() - 1) / 7) + 1
    from = Math.min(from, k)
    to = Math.max(to, k)
    const a = acc.get(k) ?? [0, 0]
    a[0] += revOf(x)
    a[1] += qtyOf(x)
    acc.set(k, a)
  }
  const days = ['', '월', '화', '수', '목', '금', '토', '일']
  const out = []
  for (let k = from; k <= to; k++) {
    const a = acc.get(k) ?? [0, 0]
    out.push({ label: range === 'DAY' ? k + '시' : range === 'WEEK' ? days[k] : k + '주', revenue: a[0], qty: a[1] })
  }
  return out
}

function typeName(db: DB, s: SakeT) {
  return db.sake_type.find((t) => t.id === s.type_id)?.name ?? null
}

function top(db: DB, p: ReturnType<typeof period>, sort: string, limit: number) {
  const acc = new Map<number, { qty: number; revenue: number }>()
  for (const x of sales(db, p.start, p.end)) {
    if (!db.sake.some((s) => s.id === x.sake_id)) continue
    const a = acc.get(x.sake_id) ?? { qty: 0, revenue: 0 }
    a.qty += qtyOf(x)
    a.revenue += revOf(x)
    acc.set(x.sake_id, a)
  }
  const total = [...acc.values()].reduce((s, a) => s + a.revenue, 0)
  const rows = [...acc].map(([id, a]) => {
    const s = db.sake.find((x) => x.id === id)!
    return { id, name: s.name, type: typeName(db, s), qty: a.qty, revenue: a.revenue,
      share: total === 0 ? 0 : Math.round((a.revenue * 1000) / total) / 10 }
  })
  rows.sort(sort === 'sales'
    ? (a, b) => b.revenue - a.revenue || b.qty - a.qty || cmp(a.name, b.name)
    : (a, b) => b.qty - a.qty || b.revenue - a.revenue || cmp(a.name, b.name))
  return rows.slice(0, limit)
}

function dashboard(db: DB, range: Range) {
  const p = period(range, kstToday())
  const now = totals(db, p.start, p.end)
  const prev = totals(db, p.prevStart, p.prevEnd)
  const threshold = settingInt(db, 'stock.low_threshold')
  const lowStock = db.sake.filter((s) => s.status === 'ON_SALE')
    .sort((a, b) => a.stock - b.stock || cmp(a.name, b.name)).slice(0, 5)
    .map((s) => ({ id: s.id, name: s.name, stock: s.stock }))
  return {
    range: range.toLowerCase(), periodLabel: p.label, compareLabel: p.compareLabel,
    revenue: now[1], revenuePrev: prev[1], qty: now[0], qtyPrev: prev[0],
    lowStockCount: db.sake.filter((s) => s.status === 'ON_SALE' && s.stock > 0 && s.stock <= threshold).length,
    soldOutCount: db.sake.filter((s) => s.status === 'SOLD_OUT' || (s.status === 'ON_SALE' && s.stock <= 0)).length,
    missingTasteCount: db.sake.filter((s) => !db.sake_taste.some((t) => t.sake_id === s.id)).length,
    lowStockThreshold: threshold, trend: trend(db, range, p), lowStock, top: top(db, p, 'qty', 5),
  }
}

function salesReport(db: DB, range: Range, sort: string) {
  const p = period(range, kstToday())
  const now = totals(db, p.start, p.end)
  const prev = totals(db, p.prevStart, p.prevEnd)
  const byType = new Map<string, number>()
  for (const x of sales(db, p.start, p.end)) {
    const s = db.sake.find((y) => y.id === x.sake_id)
    if (!s) continue
    const k = typeName(db, s) ?? '미분류'
    byType.set(k, (byType.get(k) ?? 0) + revOf(x))
  }
  const total = now[1]
  return {
    range: range.toLowerCase(), periodLabel: p.label, compareLabel: p.compareLabel,
    revenue: now[1], revenuePrev: prev[1], qty: now[0], qtyPrev: prev[0],
    avgPrice: now[0] === 0 ? 0 : Math.round(now[1] / now[0]),
    topName: top(db, p, 'qty', 1)[0]?.name ?? null,
    rows: top(db, p, sort, 500),
    types: [...byType].map(([type, revenue]) => ({ type, revenue, share: total === 0 ? 0 : Math.round((revenue * 1000) / total) / 10 }))
      .sort((a, b) => b.revenue - a.revenue),
  }
}

// ---------------------------------------------------------------- 관리자 상품 (AdminProductService)

const NEEDS_COMPLETE: Status[] = ['ON_SALE', 'SOLD_OUT', 'RESTOCK_SOON']
const TEMPS = ['차갑게', '상온', '따뜻하게']

interface ProductForm {
  name: string; nameJa: string | null; breweryId: number | null; regionId: number | null; typeId: number | null
  importerId: number | null; riceId: number | null; polishingRatio: number | null; abv: number | null; volumeMl: number | null
  smv: number | null; acidity: number | null; tagline: string | null; description: string | null; tastingNote: string | null
  tastingKeywords: string[] | null; foodPairing: string[] | null; serveTemps: string[] | null; taste: number[] | null
  tagIds: number[] | null; dinePrice: number | null; retailPrice: number | null; stock: number | null; status: Status | null
  restockDate: string | null; giftBox: boolean | null; staffPick: boolean | null
}

function missingOf(name: string | null, nameJa: string | null, photoCount: number, brewery: number | null, region: number | null,
  type: number | null, abv: unknown, volume: number | null, description: string | null, tastingNote: string | null,
  taste: boolean, dine: number | null, retail: number | null): string[] {
  const m: string[] = []
  if (!hasText(name)) m.push('제품명')
  if (!hasText(nameJa)) m.push('일본어명')
  if (photoCount === 0) m.push('제품 사진')
  if (brewery == null) m.push('양조장')
  if (region == null) m.push('생산지역')
  if (type == null) m.push('종류')
  if (abv == null) m.push('알코올 도수')
  if (volume == null) m.push('용량')
  if (!hasText(description)) m.push('상세설명')
  if (!hasText(tastingNote)) m.push('테이스팅 노트')
  if (!taste) m.push('맛 6축')
  if (dine == null && retail == null) m.push('가격(매장가 · 소매가 중 하나)')
  return m
}
const missingRow = (r: Row) => missingOf(r.s.name, r.s.name_ja, r.photos.length, r.s.brewery_id, r.s.region_id, r.s.type_id,
  r.s.abv, r.s.volume_ml, r.s.description, r.s.tasting_note, r.taste != null, r.s.dine_price, r.s.retail_price)

function checkComplete(status: Status | null, missing: string[]) {
  if (status && NEEDS_COMPLETE.includes(status) && missing.length) {
    throw bad(`필수 항목(${missing.join(', ')})이 비어 있어 ${statusLabel(status)}(으)로 저장할 수 없습니다. 비노출로 임시 저장하세요.`)
  }
}
function checkPrice(p: number | null | undefined, label: string) {
  if (p != null && p < 0) throw bad(label + '는 0원 이상이어야 합니다.')
}

function rowById(db: DB, id: number): Row {
  const r = loadAll(db).find((x) => x.s.id === id)
  if (!r) throw notFound('상품을 찾을 수 없습니다.')
  return r
}

function adminList(db: DB) {
  return loadAll(db).sort((a, b) => a.typeOrder - b.typeOrder || cmp(a.s.name, b.s.name)).map((r) => ({
    id: r.s.id, slug: r.s.slug, name: r.s.name, nameJa: r.s.name_ja, brewery: r.breweryName, type: r.typeName, region: r.regionName,
    dinePrice: r.s.dine_price, retailPrice: r.s.retail_price, stock: r.s.stock, status: r.s.status, restockDate: r.s.restock_date,
    view: r.view, viewLabel: viewLabel(r.view), missing: missingRow(r), hasTaste: r.taste != null,
    photo: photoUrl(r.photos[0] ?? null), giftBox: r.s.gift_box, staffPick: r.s.staff_pick,
  }))
}

interface BulkItem {
  id: number; dinePrice: number | null; retailPrice: number | null; status: Status | null; restockDate: string | null
  stockDelta: number | null; reason: Reason | null; saleMode: Mode | null
}

function bulkSave(db: DB, items: BulkItem[]) {
  for (const it of items) {
    const r = rowById(db, it.id)
    checkPrice(it.dinePrice, '매장가')
    checkPrice(it.retailPrice, '소매가')
    const missing = missingOf(r.s.name, r.s.name_ja, r.photos.length, r.s.brewery_id, r.s.region_id, r.s.type_id, r.s.abv,
      r.s.volume_ml, r.s.description, r.s.tasting_note, r.taste != null, it.dinePrice, it.retailPrice)
    const status = it.status ?? r.s.status
    if (status !== r.s.status) checkComplete(status, missing)
    if (it.dinePrice == null && it.retailPrice == null && NEEDS_COMPLETE.includes(status)) {
      throw bad(r.s.name + ': 매장가 · 소매가 중 하나는 있어야 합니다.')
    }
    const before = { ...r.s }
    Object.assign(r.s, { dine_price: it.dinePrice, retail_price: it.retailPrice, status, restock_date: it.restockDate })
    log(db, ADMIN, r.s.id, '매장가', won(before.dine_price), won(it.dinePrice))
    log(db, ADMIN, r.s.id, '소매가', won(before.retail_price), won(it.retailPrice))
    log(db, ADMIN, r.s.id, '판매상태', statusLabel(before.status), statusLabel(status))
    log(db, ADMIN, r.s.id, '재입고 예정일', before.restock_date, it.restockDate)
    if (it.stockDelta != null && it.stockDelta !== 0) {
      const reason = it.reason ?? (it.stockDelta < 0 ? 'SALE' : 'RESTOCK')
      moveStock(db, r.s.id, it.stockDelta, reason, it.saleMode, ADMIN)
    }
  }
}

function photoViews(db: DB, id: number) {
  return db.sake_photo.filter((p) => p.sake_id === id)
    .sort((a, b) => Number(b.is_main) - Number(a.is_main) || a.sort_order - b.sort_order || a.id - b.id)
    .map((p) => ({ id: p.id, url: photoUrl(p.file_name)!, main: p.is_main }))
}

function adminGet(db: DB, id: number) {
  const r = rowById(db, id)
  const s = r.s
  return {
    id, slug: s.slug,
    form: {
      name: s.name, nameJa: s.name_ja, breweryId: s.brewery_id, regionId: s.region_id, typeId: s.type_id,
      importerId: s.importer_id, riceId: s.rice_id, polishingRatio: s.polishing_ratio, abv: s.abv, volumeMl: s.volume_ml,
      smv: s.smv, acidity: s.acidity, tagline: s.tagline, description: s.description, tastingNote: s.tasting_note,
      tastingKeywords: s.tasting_keywords, foodPairing: s.food_pairing, serveTemps: s.serve_temps,
      taste: r.taste, tagIds: db.sake_tag.filter((x) => x.sake_id === id).map((x) => x.tag_id),
      dinePrice: s.dine_price, retailPrice: s.retail_price, stock: s.stock, status: s.status, restockDate: s.restock_date,
      giftBox: s.gift_box, staffPick: s.staff_pick,
    },
    photos: photoViews(db, id), view: r.view, missing: missingRow(r),
  }
}

function validateForm(f: ProductForm) {
  if (!hasText(f.name)) throw bad('제품명을 입력하세요.')
  if (f.tagline != null && f.tagline.length > 40) throw bad('한 줄 문구는 40자 이내입니다.')
  checkPrice(f.dinePrice, '매장가')
  checkPrice(f.retailPrice, '소매가')
  if (f.stock != null && f.stock < 0) throw bad('재고는 0병 이상이어야 합니다.')
  if (f.taste != null && f.taste.length) {
    if (f.taste.length !== 6) throw bad('맛 점수는 6축 모두 입력하세요.')
    for (const v of f.taste) if (v == null || v < 1 || v > 5 || Math.round(v * 2) !== v * 2) throw bad('맛 점수는 1~5, 0.5 단위입니다.')
  }
  if (f.serveTemps != null && !f.serveTemps.every((t) => TEMPS.includes(t))) {
    throw bad('추천 온도는 차갑게 · 상온 · 따뜻하게 중에서 고르세요.')
  }
}
const hasTaste = (f: ProductForm) => f.taste != null && f.taste.length === 6
const regionOf = (db: DB, breweryId: number | null, regionId: number | null) =>
  breweryId == null ? regionId : db.brewery.find((b) => b.id === breweryId)?.region_id ?? regionId
const arr = (l: string[] | null) => (l == null ? [] : [...new Set(l.filter(hasText).map((x) => x.trim()))])

function saveTaste(db: DB, id: number, t: number[] | null) {
  db.sake_taste = db.sake_taste.filter((x) => x.sake_id !== id)
  if (t) db.sake_taste.push({ sake_id: id, sweet: t[0], dry: t[1], acid: t[2], umami: t[3], body: t[4], aroma: t[5] })
}

function writeForm(db: DB, s: SakeT, f: ProductForm, regionId: number | null, status: Status) {
  Object.assign(s, {
    name: f.name.trim(), name_ja: trimOrNull(f.nameJa), brewery_id: f.breweryId, region_id: regionId, type_id: f.typeId,
    importer_id: f.importerId, rice_id: f.riceId, polishing_ratio: f.polishingRatio, abv: f.abv, volume_ml: f.volumeMl,
    smv: f.smv, acidity: f.acidity, tagline: trimOrNull(f.tagline), description: trimOrNull(f.description),
    tasting_note: trimOrNull(f.tastingNote), tasting_keywords: arr(f.tastingKeywords), food_pairing: arr(f.foodPairing),
    serve_temps: arr(f.serveTemps), dine_price: f.dinePrice, retail_price: f.retailPrice, status, restock_date: f.restockDate,
    gift_box: f.giftBox === true, staff_pick: f.staffPick === true,
  })
  saveTaste(db, s.id, hasTaste(f) ? f.taste : null)
  db.sake_tag = db.sake_tag.filter((x) => x.sake_id !== s.id)
  for (const t of new Set(f.tagIds ?? [])) db.sake_tag.push({ sake_id: s.id, tag_id: t })
}

function uniqueSlug(db: DB, name: string) {
  let base = name.trim().toLowerCase().replace(/[^\p{Alphabetic}\p{Nd}]+/gu, '-').replace(/^-+|-+$/g, '')
  if (!base) base = 'sake'
  if (base.length > 100) base = base.slice(0, 100)
  let slug = base
  for (let i = 2; db.sake.some((s) => s.slug === slug); i++) slug = base + '-' + i
  return slug
}

const emptySake = (id: number, slug: string, name: string, status: Status): SakeT => ({
  id, slug, name, name_ja: null, brewery_id: null, region_id: null, type_id: null, importer_id: null, rice_id: null,
  polishing_ratio: null, abv: null, volume_ml: null, smv: null, acidity: null, tagline: null, description: null,
  tasting_note: null, tasting_keywords: [], food_pairing: [], serve_temps: [], dine_price: null, retail_price: null,
  stock: 0, status, restock_date: null, gift_box: false, staff_pick: false,
})

function createProduct(db: DB, f: ProductForm) {
  validateForm(f)
  const regionId = regionOf(db, f.breweryId, f.regionId)
  const status = f.status ?? 'HIDDEN'
  checkComplete(status, missingOf(f.name, f.nameJa, 0, f.breweryId, regionId, f.typeId, f.abv, f.volumeMl, f.description,
    f.tastingNote, hasTaste(f), f.dinePrice, f.retailPrice))
  const s = emptySake(nextId(db.sake), uniqueSlug(db, f.name), f.name.trim(), status)
  db.sake.push(s)
  writeForm(db, s, f, regionId, status)
  const initial = f.stock ?? 0
  if (initial > 0) moveStock(db, s.id, initial, 'RESTOCK', null, ADMIN)
  log(db, ADMIN, s.id, '상품 등록', null, f.name.trim())
  return { id: s.id }
}

const tasteText = (t: number[] | null) => (t == null ? null : t.map((v) => numText(v)).join(' · '))
const tagText = (r: Row) => r.tags.map((t) => t.name).join(', ')

function updateProduct(db: DB, id: number, f: ProductForm) {
  validateForm(f)
  const b = rowById(db, id)
  const before = { ...b, s: { ...b.s } }
  const regionId = regionOf(db, f.breweryId, f.regionId)
  const status = f.status ?? before.s.status
  checkComplete(status, missingOf(f.name, f.nameJa, before.photos.length, f.breweryId, regionId, f.typeId, f.abv, f.volumeMl,
    f.description, f.tastingNote, hasTaste(f), f.dinePrice, f.retailPrice))
  writeForm(db, b.s, f, regionId, status)
  if (f.stock != null && f.stock !== before.s.stock) {
    const delta = f.stock - before.s.stock
    moveStock(db, id, delta, delta > 0 ? 'RESTOCK' : 'ADJUST', null, ADMIN)
  }
  const a = rowById(db, id)
  const diffs: [string, unknown, unknown][] = [
    ['제품명', before.s.name, a.s.name], ['일본어명', before.s.name_ja, a.s.name_ja],
    ['양조장', before.breweryName, a.breweryName], ['종류', before.typeName, a.typeName],
    ['매장가', won(before.s.dine_price), won(a.s.dine_price)], ['소매가', won(before.s.retail_price), won(a.s.retail_price)],
    ['판매상태', statusLabel(before.s.status), statusLabel(a.s.status)], ['재입고 예정일', before.s.restock_date, a.s.restock_date],
    ['한 줄 문구', before.s.tagline, a.s.tagline], ['맛 6축', tasteText(before.taste), tasteText(a.taste)],
    ['추천 태그', tagText(before), tagText(a)], ['기프트박스', before.s.gift_box, a.s.gift_box], ['직원 추천', before.s.staff_pick, a.s.staff_pick],
  ]
  for (const [k, x, y] of diffs) log(db, ADMIN, id, k, x, y)
  if (before.s.description !== a.s.description) log(db, ADMIN, id, '상세설명', '(이전 내용)', '(수정됨)')
  if (before.s.tasting_note !== a.s.tasting_note) log(db, ADMIN, id, '테이스팅 노트', '(이전 내용)', '(수정됨)')
  return adminGet(db, id)
}

/** 시연: 사진은 브라우저에서 줄여(긴 변 640px · JPEG) data: 주소로 저장 */
async function shrink(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 640 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.8)
}

async function addPhotos(db: DB, id: number, form: FormData | undefined) {
  if (!db.sake.some((s) => s.id === id)) throw notFound('상품을 찾을 수 없습니다.')
  const files = (form?.getAll('files') ?? []).filter((f): f is File => f instanceof File)
  const existing = db.sake_photo.filter((p) => p.sake_id === id).length
  if (existing + files.length > 5) throw bad('사진은 최대 5장입니다.')
  let order = existing
  for (const file of files) {
    let url: string
    try {
      url = await shrink(file)
    } catch {
      throw bad('사진을 읽지 못했습니다. JPG · PNG 파일을 올려 주세요.')
    }
    db.sake_photo.push({ id: nextId(db.sake_photo), sake_id: id, file_name: url, sort_order: order, is_main: order === 0 })
    order++
  }
  log(db, ADMIN, id, '제품 사진', existing + '장', order + '장')
  return photoViews(db, id)
}

function setMainPhoto(db: DB, id: number, photoId: number) {
  if (!db.sake_photo.some((p) => p.id === photoId && p.sake_id === id)) throw notFound('사진을 찾을 수 없습니다.')
  db.sake_photo.filter((p) => p.sake_id === id).forEach((p) => (p.is_main = p.id === photoId))
  return photoViews(db, id)
}

function removePhoto(db: DB, id: number, photoId: number) {
  const p = db.sake_photo.find((x) => x.id === photoId && x.sake_id === id)
  if (!p) throw notFound('사진을 찾을 수 없습니다.')
  const r = rowById(db, id)
  if (r.photos.length === 1 && NEEDS_COMPLETE.includes(r.s.status)) {
    throw bad('고객에게 보이는 상품은 사진이 1장 이상 있어야 합니다. 판매상태를 비노출로 바꾼 뒤 지우세요.')
  }
  db.sake_photo = db.sake_photo.filter((x) => x.id !== photoId)
  if (p.is_main) {
    const next = db.sake_photo.filter((x) => x.sake_id === id).sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)[0]
    if (next) next.is_main = true
  }
  log(db, ADMIN, id, '제품 사진', r.photos.length + '장', r.photos.length - 1 + '장')
  return photoViews(db, id)
}

// ---------------------------------------------------------------- 태그 · 맛점수 (TagService)

const GRP_ORDER: Grp[] = ['STYLE', 'PAIRING', 'TARGET', 'SEASON', 'ETC']

function tagList(db: DB) {
  return [...db.tag]
    .sort((a, b) => GRP_ORDER.indexOf(a.grp) - GRP_ORDER.indexOf(b.grp) || a.sort_order - b.sort_order || cmp(a.name, b.name))
    .map((t) => ({ id: t.id, name: t.name, grp: t.grp, visible: t.visible, sortOrder: t.sort_order, active: t.active,
      usage: db.sake_tag.filter((x) => x.tag_id === t.id).length }))
}

interface TagUpsert { name?: string; grp?: Grp; visible?: boolean | null; sortOrder?: number | null; active?: boolean | null }

function validateTag(db: DB, u: TagUpsert, id: number | null) {
  if (!u || !hasText(u.name)) throw bad('태그 이름을 입력하세요.')
  if (!u.grp) throw bad('태그 그룹을 고르세요.')
  if (db.tag.some((t) => t.name === u.name!.trim() && t.id !== id)) throw bad('같은 이름의 태그가 있습니다.')
}

function tastes(db: DB) {
  const typeOf = (s: SakeT) => db.sake_type.find((t) => t.id === s.type_id)
  return [...db.sake]
    .sort((a, b) => (typeOf(a)?.sort_order ?? 999) - (typeOf(b)?.sort_order ?? 999) || cmp(a.name, b.name))
    .map((s) => ({ sakeId: s.id, name: s.name, type: typeOf(s)?.name ?? null, status: statusLabel(s.status), taste: tasteOf(db, s.id) }))
}

function saveTastes(db: DB, rows: { sakeId: number; taste: number[] | null }[]) {
  for (const t of rows) {
    if (t.taste == null || t.taste.length !== 6) throw bad('맛 점수는 6축 모두 입력하세요.')
    for (const v of t.taste) if (v == null || v < 1 || v > 5 || Math.round(v * 2) !== v * 2) throw bad('맛 점수는 1~5, 0.5 단위입니다.')
    const b = tasteOf(db, t.sakeId)
    saveTaste(db, t.sakeId, t.taste)
    log(db, ADMIN, t.sakeId, '맛 6축', b == null ? null : b.map((v) => v.toFixed(1)).join(' · '), t.taste.map((v) => v.toFixed(1)).join(' · '))
  }
}

// ---------------------------------------------------------------- 마스터 (MasterService)

type Kind = 'region' | 'type' | 'importer' | 'brewery' | 'rice'
const KIND_LABEL: Record<Kind, string> = { region: '지역', type: '종류', importer: '수입사', brewery: '양조장', rice: '사용쌀' }
const REF: Record<Kind, keyof SakeT> = { region: 'region_id', type: 'type_id', importer: 'importer_id', brewery: 'brewery_id', rice: 'rice_id' }

function kindOf(k: string): Kind {
  if (k in KIND_LABEL) return k as Kind
  throw notFound('알 수 없는 마스터 종류입니다.')
}
function table(db: DB, k: Kind): { id: number; name: string; sort_order: number; active: boolean }[] {
  return k === 'type' ? db.sake_type : db[k]
}
const usageOf = (db: DB, k: Kind, id: number) => db.sake.filter((s) => s[REF[k]] === id).length

function masterList(db: DB, k: Kind) {
  const rows = [...table(db, k)].sort((a, b) => a.sort_order - b.sort_order || cmp(a.name, b.name))
  return rows.map((r) => {
    const base = { id: r.id, name: r.name, nameJa: null as string | null, province: null as string | null, regionId: null as number | null,
      regionName: null as string | null, sortOrder: r.sort_order, active: r.active, usage: usageOf(db, k, r.id) }
    if (k === 'brewery') {
      const b = r as (typeof db.brewery)[number]
      return { ...base, nameJa: b.name_ja, regionId: b.region_id, regionName: db.region.find((x) => x.id === b.region_id)?.name ?? null }
    }
    if (k === 'region') return { ...base, province: (r as (typeof db.region)[number]).province }
    return base
  })
}

interface MasterUpsert { name?: string; nameJa?: string | null; province?: string | null; regionId?: number | null; sortOrder?: number | null; active?: boolean | null }

function validateMaster(db: DB, k: Kind, u: MasterUpsert, id: number | null) {
  if (!u || !hasText(u.name)) throw bad('이름을 입력하세요.')
  if (k === 'region' && !hasText(u.province)) throw bad('지방 그룹을 입력하세요.')
  if (k === 'brewery' && u.regionId == null) throw bad('양조장의 지역을 고르세요.')
  if (table(db, k).some((r) => r.name === u.name!.trim() && r.id !== id)) throw bad(`같은 이름의 ${KIND_LABEL[k]}이(가) 있습니다.`)
}

function masterCreate(db: DB, k: Kind, u: MasterUpsert) {
  validateMaster(db, k, u, null)
  const rows = table(db, k)
  const id = nextId(rows)
  const base = { id, name: u.name!.trim(), sort_order: u.sortOrder ?? 0, active: true }
  if (k === 'region') db.region.push({ ...base, province: u.province!.trim() })
  else if (k === 'brewery') db.brewery.push({ ...base, name_ja: u.nameJa ?? null, region_id: u.regionId! })
  else rows.push(base)
  return { id }
}

function masterUpdate(db: DB, k: Kind, id: number, u: MasterUpsert) {
  validateMaster(db, k, u, id)
  const r = table(db, k).find((x) => x.id === id)
  if (!r) throw notFound(KIND_LABEL[k] + '을(를) 찾을 수 없습니다.')
  Object.assign(r, { name: u.name!.trim(), sort_order: u.sortOrder ?? 0, active: u.active == null || u.active })
  if (k === 'region') (r as (typeof db.region)[number]).province = u.province!.trim()
  if (k === 'brewery') {
    Object.assign(r, { name_ja: u.nameJa ?? null, region_id: u.regionId })
    db.sake.filter((s) => s.brewery_id === id).forEach((s) => (s.region_id = u.regionId ?? null))
  }
}

function masterDelete(db: DB, k: Kind, id: number) {
  let usage = usageOf(db, k, id)
  if (k === 'region') usage += db.brewery.filter((b) => b.region_id === id).length
  const rows = table(db, k)
  if (usage > 0) {
    const r = rows.find((x) => x.id === id)
    if (r) r.active = false
    return { deleted: false, hidden: true, message: `사용 중인 ${KIND_LABEL[k]}이라 삭제하지 않고 숨겼습니다.` }
  }
  const i = rows.findIndex((x) => x.id === id)
  if (i >= 0) rows.splice(i, 1)
  return { deleted: true, hidden: false, message: KIND_LABEL[k] + '을(를) 삭제했습니다.' }
}

// ---------------------------------------------------------------- QR (QrService)

const qrPath = (id: number, code: string) => `/s/${id}?c=${code}`

function qrList(db: DB, mode: Mode) {
  return db.sake.filter((s) => s.status !== 'HIDDEN').sort((a, b) => cmp(a.name, b.name)).map((s) => {
    const code = db.qr_code.find((q) => q.sake_id === s.id && q.price_mode === mode && !q.revoked)?.code ?? null
    return { sakeId: s.id, name: s.name, nameJa: s.name_ja, status: statusLabel(s.status), code, path: code == null ? null : qrPath(s.id, code) }
  })
}

function qrIssue(db: DB, sakeIds: number[], mode: Mode, reissue: boolean) {
  if (mode === 'DINE' && setting(db, 'qr.table_enabled') !== 'true') throw bad('테이블용 QR 을 쓰지 않도록 설정되어 있습니다 (환경설정).')
  return sakeIds.map((id) => {
    const s = db.sake.find((x) => x.id === id)
    if (!s) throw notFound('상품을 찾을 수 없습니다: ' + id)
    const active = db.qr_code.find((q) => q.sake_id === id && q.price_mode === mode && !q.revoked)
    let code = active?.code ?? null
    if (code == null || reissue) {
      if (active) active.revoked = true
      do code = randomCode(8)
      while (db.qr_code.some((q) => q.code === code))
      db.qr_code.push({ code, sake_id: id, price_mode: mode, revoked: false, created_at: new Date().toISOString() })
    }
    return { sakeId: id, name: s.name, nameJa: s.name_ja, status: statusLabel(s.status), code, path: qrPath(id, code) }
  })
}

// ---------------------------------------------------------------- 관리자 로그인 (시연: 계정 하나 · 이 탭에서만 유지)

const loggedIn = () => sessionStorage.getItem(SESSION_KEY) != null
let loginFails = 0

function login(db: DB, body: { email?: string; password?: string }) {
  if (body?.email?.trim().toLowerCase() === db.demo.adminEmail && body?.password === db.demo.adminPassword) {
    loginFails = 0
    sessionStorage.setItem(SESSION_KEY, db.demo.adminEmail)
    return { email: db.demo.adminEmail }
  }
  loginFails += 1
  throw new DemoError(401, `이메일 또는 비밀번호가 올바르지 않습니다. (시연 계정: ${db.demo.adminEmail} / ${db.demo.adminPassword})`)
}

// ---------------------------------------------------------------- 라우터

const DEMO_ONLY = '시연 모드에서는 쓸 수 없는 기능입니다.'

export async function handle(req: DemoRequest): Promise<unknown> {
  const db = getDb()
  const url = new URL(req.path, 'http://demo')
  const p = url.pathname.replace(/\/+$/, '')
  const sp = url.searchParams
  const m = req.method
  const body = (req.body ?? {}) as Record<string, unknown>
  const seg = p.split('/').slice(2) // ['products', 'slug'] …
  const num = (s: string | undefined) => {
    const n = Number(s)
    if (!Number.isInteger(n)) throw bad('요청 형식이 올바르지 않습니다.')
    return n
  }
  const write = <T>(v: T): T => {
    saveDb()
    return v
  }

  // ---- 고객
  if (m === 'GET' && p === '/api/health') return { status: 'ok' }
  if (m === 'GET' && p === '/api/boot') {
    return {
      storeName: setting(db, 'store.name'), homeLabel: setting(db, 'home.label'), homeTitle: setting(db, 'home.title'),
      homeSubtitle: setting(db, 'home.subtitle'), photoBg: setting(db, 'display.photo_bg'), soldoutDisplay: setting(db, 'display.soldout'),
      idleReset: setting(db, 'kiosk.idle_reset') === 'true', idleSeconds: settingInt(db, 'kiosk.idle_seconds'),
      mode: modeView(resolveMode(db, req)), axes: root.axes,
      priceBands: root.priceBands.map((b) => ({ key: b.key, label: b.label })),
      styles: root.styles.map((s) => ({ key: s.key, label: s.label })),
    }
  }
  if (m === 'GET' && p === '/api/products') return listProducts(db, parseQuery(sp), resolveMode(db, req))
  if (m === 'GET' && seg[0] === 'products' && seg.length === 2) {
    const r = loadAll(db).find((x) => x.s.slug === decodeURIComponent(seg[1]))
    if (!r) throw notFound('상품을 찾을 수 없습니다.')
    return detail(db, r, resolveMode(db, req))
  }
  if (m === 'GET' && seg[0] === 's' && seg.length === 2) {
    const id = num(seg[1])
    const r = loadAll(db).find((x) => x.s.id === id)
    if (!r) throw notFound('상품을 찾을 수 없습니다.')
    const c = sp.get('c')
    if (!hasText(c)) {
      const mode = resolveMode(db, req)
      return { modeToken: null, keepMode: true, mode: modeView(mode), detail: detail(db, r, mode) }
    }
    const fromQr = db.qr_code.find((q) => q.code === c && q.sake_id === id && !q.revoked)?.price_mode ?? null
    const mode = fromQr ?? defaultMode(db, false)
    return { modeToken: fromQr ? tokenOf(db, fromQr) : null, keepMode: false, mode: modeView(mode), detail: detail(db, r, mode) }
  }
  if (m === 'GET' && p === '/api/recommend/flows') return flows()
  if (m === 'POST' && p === '/api/recommend') return write(recommend(db, req))
  if (m === 'POST' && seg[0] === 'recommend' && seg[2] === 'click') return undefined
  if (m === 'POST' && p === '/api/staff/verify-pin') return verifyPin(db, body.pin)

  // ---- 관리자 로그인
  if (m === 'POST' && p === '/api/admin/auth/login') return login(db, body)
  if (m === 'POST' && p === '/api/admin/auth/reset-request') {
    return { message: '시연 모드에서는 메일을 보내지 않습니다. 시연 계정: ' + db.demo.adminEmail + ' / ' + db.demo.adminPassword }
  }
  if (m === 'POST' && p === '/api/admin/auth/reset') throw bad(DEMO_ONLY)
  if (!p.startsWith('/api/admin/')) throw notFound('없는 주소입니다.')
  if (!loggedIn()) throw new DemoError(401, '로그인이 필요합니다.')

  // ---- 관리자 (로그인 후)
  const a = seg.slice(1) // ['products', '3'] …
  if (m === 'GET' && p === '/api/admin/auth/me') return { email: sessionStorage.getItem(SESSION_KEY) }
  if (m === 'POST' && p === '/api/admin/auth/logout') {
    sessionStorage.removeItem(SESSION_KEY)
    return undefined
  }
  if (m === 'PUT' && p === '/api/admin/auth/password') return { message: '시연 모드라 비밀번호는 바뀌지 않습니다.' }

  if (m === 'GET' && p === '/api/admin/dashboard') return dashboard(db, parseRange(sp.get('range')))
  if (m === 'GET' && p === '/api/admin/sales') return salesReport(db, parseRange(sp.get('range')), sp.get('sort') ?? 'qty')

  if (a[0] === 'products') {
    if (m === 'GET' && a.length === 1) return adminList(db)
    if (m === 'POST' && a[1] === 'bulk') {
      const items = (body.items ?? []) as BulkItem[]
      if (!items.length) throw bad('저장할 변경이 없습니다.')
      bulkSave(db, items)
      return write(adminList(db))
    }
    if (m === 'POST' && a[1] === 'import') throw bad('시연 모드에서는 CSV 가져오기를 쓸 수 없습니다. 상품 등록 화면에서 직접 넣어 보세요.')
    if (m === 'POST' && a.length === 1) return write(createProduct(db, body as unknown as ProductForm))
    const id = num(a[1])
    if (m === 'GET' && a.length === 2) return adminGet(db, id)
    if (m === 'PUT' && a.length === 2) return write(updateProduct(db, id, body as unknown as ProductForm))
    if (a[2] === 'photos') {
      if (m === 'POST' && a.length === 3) return write(await addPhotos(db, id, req.form))
      if (m === 'PUT' && a[4] === 'main') return write(setMainPhoto(db, id, num(a[3])))
      if (m === 'DELETE' && a.length === 4) return write(removePhoto(db, id, num(a[3])))
    }
  }

  if (a[0] === 'tags') {
    if (m === 'GET' && a.length === 1) return tagList(db)
    if (m === 'POST' && a.length === 1) {
      const u = body as TagUpsert
      validateTag(db, u, null)
      const id = nextId(db.tag)
      db.tag.push({ id, name: u.name!.trim(), grp: u.grp!, visible: u.visible == null || u.visible, sort_order: u.sortOrder ?? 0, active: true })
      return write({ id })
    }
    const id = num(a[1])
    if (m === 'PUT') {
      const u = body as TagUpsert
      validateTag(db, u, id)
      const t = db.tag.find((x) => x.id === id)
      if (!t) throw notFound('태그를 찾을 수 없습니다.')
      Object.assign(t, { name: u.name!.trim(), grp: u.grp!, visible: u.visible == null || u.visible, sort_order: u.sortOrder ?? 0,
        active: u.active == null || u.active })
      return write(undefined)
    }
    if (m === 'DELETE') {
      if (db.sake_tag.some((x) => x.tag_id === id)) {
        const t = db.tag.find((x) => x.id === id)
        if (t) t.active = false
        return write({ deleted: false, hidden: true, message: '사용 중인 태그라 삭제하지 않고 숨겼습니다.' })
      }
      db.tag = db.tag.filter((x) => x.id !== id)
      return write({ deleted: true, hidden: false, message: '태그를 삭제했습니다.' })
    }
  }
  if (a[0] === 'tastes') {
    if (m === 'GET') return tastes(db)
    if (m === 'PUT') {
      saveTastes(db, (body.items ?? []) as { sakeId: number; taste: number[] | null }[])
      return write(tastes(db))
    }
  }

  if (a[0] === 'masters' && a[1]) {
    const k = kindOf(a[1])
    if (m === 'GET' && a.length === 2) return masterList(db, k)
    if (m === 'POST' && a.length === 2) return write(masterCreate(db, k, body as MasterUpsert))
    const id = num(a[2])
    if (m === 'PUT') {
      masterUpdate(db, k, id, body as MasterUpsert)
      return write(undefined)
    }
    if (m === 'DELETE') return write(masterDelete(db, k, id))
  }

  if (a[0] === 'qr') {
    if (m === 'GET') {
      const mode = (sp.get('mode') ?? 'RETAIL') as Mode
      if (mode !== 'DINE' && mode !== 'RETAIL') throw bad('요청 형식이 올바르지 않습니다.')
      return qrList(db, mode)
    }
    if (m === 'POST') {
      const b = body as { sakeIds?: number[]; mode?: Mode; reissue?: boolean }
      if (!b.sakeIds?.length) throw bad('상품을 고르세요.')
      if (!b.mode) throw bad('진열대용 / 테이블용을 고르세요.')
      return write(qrIssue(db, b.sakeIds, b.mode, b.reissue === true))
    }
  }

  if (a[0] === 'settings') {
    if (m === 'GET' && a.length === 1) return editableSettings(db)
    if (m === 'PUT' && a.length === 1) {
      for (const [k, v] of Object.entries(body)) {
        const rule = RULES[k]
        if (!rule) throw bad('알 수 없는 설정입니다: ' + k)
        if (typeof v !== 'string' || !rule.test(v)) throw bad('설정값이 올바르지 않습니다: ' + k)
      }
      for (const [k, v] of Object.entries(body)) putSetting(db, k, v as string)
      return write(editableSettings(db))
    }
    if (m === 'PUT' && a[1] === 'pin') {
      const pin = body.pin
      if (typeof pin !== 'string' || !/^\d{4}$/.test(pin)) throw bad('직원 PIN 은 숫자 4자리입니다.')
      db.demo.pin = pin
      pinFails = 0
      pinLockedUntil = 0
      return write({ message: '직원 PIN 을 바꿨습니다.' })
    }
  }

  if (m === 'GET' && a[0] === 'history') {
    const days = Number(sp.get('days') ?? '30')
    if (!Number.isInteger(days)) throw bad('요청 형식이 올바르지 않습니다.')
    return history(db, days, sp.get('q'))
  }

  throw notFound('없는 주소입니다.')
}
