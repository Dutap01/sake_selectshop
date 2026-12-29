import { beforeAll, describe, expect, it } from 'vitest'
import { handle, type DemoRequest } from './server'

/** 시연 서버(src/demo) 가 화면이 부르는 주소마다 백엔드와 같은 모양으로 답하는지 */
beforeAll(() => {
  const store = new Map<string, string>()
  const storage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  }
  Object.assign(globalThis, { window: { localStorage: storage }, sessionStorage: storage })
})

const call = (method: string, path: string, body?: unknown, device: DemoRequest['device'] = 'kiosk') =>
  handle({ method, path, body, token: null, device }) as Promise<any>

describe('시연 서버', () => {
  it('고객: 첫 화면 · 목록 · 상세 · 추천', async () => {
    const boot = await call('GET', '/api/boot')
    expect(boot.mode.label).toBe('매장 식사')
    expect(boot.axes).toHaveLength(6)

    const list = await call('GET', '/api/products?tab=all')
    expect(list.total).toBeGreaterThan(20)
    expect(list.items[0].photo).toMatch(/^\/demo-photos\//)
    expect(list.facets.taste).toHaveLength(6)
    expect(list.tabChips.length).toBeGreaterThan(0)

    const filtered = await call('GET', '/api/products?tab=type&taste=1:4')
    expect(filtered.total).toBeLessThanOrEqual(list.total)

    const d = await call('GET', '/api/products/' + encodeURIComponent(list.items[0].slug))
    expect(d.name).toBe(list.items[0].name)
    expect(d.info.length).toBeGreaterThan(0)
    expect(d.similar.length).toBeGreaterThan(0)

    const flows = await call('GET', '/api/recommend/flows')
    expect(flows.length).toBeGreaterThan(0)
    const flow = flows[0]
    const answers = Object.fromEntries(flow.questions.map((q: any) => [q.key, q.options[0].key]))
    const r = await call('POST', '/api/recommend', { flow: flow.key, answers })
    expect(r.items.length).toBeGreaterThan(0)
    expect(r.summary).toBeTruthy()
  })

  it('직원 PIN', async () => {
    const no = await call('POST', '/api/staff/verify-pin', { pin: '0000' })
    expect(no.ok).toBe(false)
    const ok = await call('POST', '/api/staff/verify-pin', { pin: '1234' })
    expect(ok.ok).toBe(true)
    expect(ok.options).toHaveLength(2)
  })

  it('관리자: 로그인 전에는 401, 로그인 후 대시보드 · 판매 · 상품 수정', async () => {
    await expect(call('GET', '/api/admin/dashboard?range=day')).rejects.toMatchObject({ status: 401 })
    await expect(call('POST', '/api/admin/auth/login', { email: 'admin@example.com', password: 'x' })).rejects.toMatchObject({ status: 401 })
    await call('POST', '/api/admin/auth/login', { email: 'admin@example.com', password: 'admin1234' })

    const month = await call('GET', '/api/admin/dashboard?range=month')
    expect(month.trend.length).toBeGreaterThan(0)
    const sales = await call('GET', '/api/admin/sales?range=month&sort=sales')
    expect(sales.rows.length).toBeGreaterThan(0)

    const products = await call('GET', '/api/admin/products')
    const p = products.find((x: any) => x.view === 'ON_SALE')
    const before = await call('GET', '/api/admin/products/' + p.id)
    await call('PUT', '/api/admin/products/' + p.id, { ...before.form, tagline: '시연 수정' })
    const after = await call('GET', '/api/admin/products/' + p.id)
    expect(after.form.tagline).toBe('시연 수정')

    await call('POST', '/api/admin/products/bulk', {
      items: [{ id: p.id, dinePrice: p.dinePrice, retailPrice: p.retailPrice, status: p.status, restockDate: p.restockDate, stockDelta: -1, reason: 'SALE', saleMode: 'DINE' }],
    })
    const today = await call('GET', '/api/admin/dashboard?range=day')
    expect(today.qty).toBeGreaterThan(0)
    const history = await call('GET', '/api/admin/history?days=1')
    expect(history.some((h: any) => h.field === '한 줄 문구')).toBe(true)

    const qr = await call('POST', '/api/admin/qr', { sakeIds: [p.id], mode: 'RETAIL' })
    const entry = await call('GET', qr[0].path.replace('/s/', '/api/s/'), undefined, 'phone')
    expect(entry.modeToken).toBeTruthy()

    for (const k of ['region', 'type', 'importer', 'brewery', 'rice']) expect((await call('GET', '/api/admin/masters/' + k)).length).toBeGreaterThan(0)
    expect((await call('GET', '/api/admin/tags')).length).toBeGreaterThan(0)
    expect((await call('GET', '/api/admin/tastes')).length).toBe(30)
    expect((await call('GET', '/api/admin/settings'))['store.name']).toBeTruthy()
  })
})
