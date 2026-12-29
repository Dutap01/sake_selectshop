/**
 * 시연 모드(VITE_DEMO=1) 전용 — 브라우저 안의 가짜 DB.
 * seed.json = 개발 백엔드(가상 상품 30종 · 판매 기록)를 띄워 테이블을 그대로 뽑은 것 (setting-script/export_demo_seed.sh).
 * 판매 · 이력 시각은 "뽑은 시각 기준 몇 일 전" 이라, 열 때마다 지금 기준으로 옮겨 대시보드가 늘 최근 데이터를 보여 준다.
 * 고친 내용은 이 브라우저의 localStorage 에만 남는다 (다른 사람에게 보이지 않음).
 */
import seed from './seed.json'

export type Grp = 'STYLE' | 'PAIRING' | 'TARGET' | 'SEASON' | 'ETC'
export type Status = 'ON_SALE' | 'SOLD_OUT' | 'RESTOCK_SOON' | 'SEASON_END' | 'HIDDEN'
export type Mode = 'DINE' | 'RETAIL'
export type Reason = 'SALE' | 'RESTOCK' | 'DAMAGE' | 'TASTING' | 'ADJUST'

export interface RegionT { id: number; name: string; province: string; sort_order: number; active: boolean }
export interface BreweryT { id: number; name: string; name_ja: string | null; region_id: number; sort_order: number; active: boolean }
export interface SimpleT { id: number; name: string; sort_order: number; active: boolean }
export interface TagT { id: number; name: string; grp: Grp; visible: boolean; sort_order: number; active: boolean }
export interface SakeT {
  id: number; slug: string; name: string; name_ja: string | null
  brewery_id: number | null; region_id: number | null; type_id: number | null; importer_id: number | null; rice_id: number | null
  polishing_ratio: number | null; abv: number | null; volume_ml: number | null; smv: number | null; acidity: number | null
  tagline: string | null; description: string | null; tasting_note: string | null
  tasting_keywords: string[]; food_pairing: string[]; serve_temps: string[]
  dine_price: number | null; retail_price: number | null; stock: number; status: Status; restock_date: string | null
  gift_box: boolean; staff_pick: boolean
}
export interface TasteT { sake_id: number; sweet: number; dry: number; acid: number; umami: number; body: number; aroma: number }
export interface PhotoT { id: number; sake_id: number; file_name: string; sort_order: number; is_main: boolean }
export interface SakeTagT { sake_id: number; tag_id: number }
export interface MoveT {
  id: number; sake_id: number; delta: number; reason: Reason; unit_price: number | null; price_mode: Mode | null
  device: string | null; created_at: string
}
export interface QrT { code: string; sake_id: number; price_mode: Mode; revoked: boolean; created_at: string }
export interface SettingT { key: string; value: string }
export interface LogT {
  id: number; created_at: string; device: string; sake_id: number | null; field: string
  before_value: string | null; after_value: string | null
}

export interface DB {
  region: RegionT[]
  brewery: BreweryT[]
  sake_type: SimpleT[]
  importer: SimpleT[]
  rice: SimpleT[]
  tag: TagT[]
  sake: SakeT[]
  sake_taste: TasteT[]
  sake_photo: PhotoT[]
  sake_tag: SakeTagT[]
  stock_movement: MoveT[]
  qr_code: QrT[]
  setting: SettingT[]
  change_log: LogT[]
  /** 시연 전용 (백엔드에는 없는 값) */
  demo: { pin: string; adminEmail: string; adminPassword: string; recoLogId: number }
}

interface Seed extends Omit<DB, 'demo'> {
  exportedAt: string
}

const KEY = 'sake-demo-db-v1'
const DAY = 86_400_000

function fromSeed(): DB {
  const s = structuredClone(seed) as unknown as Seed
  const shift = Date.now() - Date.parse(s.exportedAt)
  const shiftDays = Math.round(shift / DAY)
  const move = (iso: string) => new Date(Date.parse(iso) + shift).toISOString()
  const moveDate = (d: string | null) => {
    if (!d) return d
    const t = new Date(Date.parse(d + 'T00:00:00Z') + shiftDays * DAY)
    return t.toISOString().slice(0, 10)
  }
  s.stock_movement.forEach((m) => (m.created_at = move(m.created_at)))
  s.change_log.forEach((l) => (l.created_at = move(l.created_at)))
  s.qr_code.forEach((q) => (q.created_at = move(q.created_at)))
  s.sake.forEach((x) => (x.restock_date = moveDate(x.restock_date)))
  const { exportedAt: _, ...tables } = s
  return { ...tables, demo: { pin: '1234', adminEmail: 'admin@example.com', adminPassword: 'admin1234', recoLogId: 0 } }
}

let db: DB | null = null

export function getDb(): DB {
  if (db) return db
  try {
    const saved = window.localStorage.getItem(KEY)
    if (saved) db = JSON.parse(saved) as DB
  } catch {
    /* 저장소를 못 쓰면 메모리로만 */
  }
  db ??= fromSeed()
  return db
}

export function saveDb(): void {
  if (!db) return
  try {
    window.localStorage.setItem(KEY, JSON.stringify(db))
  } catch {
    /* 용량 초과 등 — 새로고침하면 마지막 저장 상태로 */
  }
}

/** 시연 데이터를 처음 상태로 */
export function resetDb(): void {
  db = fromSeed()
  saveDb()
}

export function nextId(rows: { id: number }[]): number {
  return rows.reduce((m, r) => Math.max(m, r.id), 0) + 1
}
