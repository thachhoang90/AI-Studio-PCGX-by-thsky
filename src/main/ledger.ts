import { readFile } from 'node:fs/promises'
import { LEDGER_MAX, cleanLedgerEntry, cleanPrice, priceKey, type LedgerEntry, type ModelPrice, type PriceTable } from '../shared/cost'
import { writeJsonAtomic } from './jsonFile'

// Sổ chi phí trên máy: mỗi lần gọi API ghi một dòng (số token, số ảnh), kèm bảng giá anh nhập.

export class Ledger {
  private entries: LedgerEntry[] = []
  private prices: PriceTable = {}
  private loaded = false
  private queue: Promise<void> = Promise.resolve()
  private timer: ReturnType<typeof setTimeout> | undefined

  constructor(private readonly file: string) {}

  async load(): Promise<void> {
    if (this.loaded) return
    this.loaded = true
    try {
      const root = JSON.parse(await readFile(this.file, 'utf8')) as Record<string, unknown>
      this.entries = (Array.isArray(root['entries']) ? root['entries'] : []).map(cleanLedgerEntry).filter((e): e is LedgerEntry => e !== null).slice(-LEDGER_MAX)
      const p = root['prices'] !== null && typeof root['prices'] === 'object' ? (root['prices'] as Record<string, unknown>) : {}
      for (const [k, v] of Object.entries(p)) {
        const c = cleanPrice(v)
        if (c && /^[a-z0-9-]{1,60}\|[A-Za-z0-9._:/@-]{1,120}$/.test(k)) this.prices[k] = c
      }
    } catch {
      this.entries = []
    }
  }

  data(): { entries: LedgerEntry[]; prices: PriceTable } {
    return { entries: [...this.entries], prices: { ...this.prices } }
  }

  record(e: Omit<LedgerEntry, 'at'> & { at?: number }): void {
    this.entries.push({ ...e, at: e.at ?? Date.now() })
    if (this.entries.length > LEDGER_MAX) this.entries = this.entries.slice(-LEDGER_MAX)
    // Gom ghi file: nhiều lượt gần nhau chỉ ghi một lần.
    clearTimeout(this.timer)
    this.timer = setTimeout(() => void this.save(), 1000)
  }

  async setPrice(conn: string, model: string, price: ModelPrice | null): Promise<void> {
    const key = priceKey(conn, model)
    if (price) this.prices[key] = price
    else delete this.prices[key]
    await this.save()
  }

  /** Giá đọc được từ danh sách model: chỉ điền khi anh chưa tự nhập. */
  async setAutoPrices(conn: string, list: readonly { model: string; input: number; output: number }[]): Promise<void> {
    let changed = false
    for (const p of list) {
      const key = priceKey(conn, p.model)
      if (this.prices[key]?.source === 'manual') continue
      this.prices[key] = { input: p.input, output: p.output, image: 0, source: 'auto' }
      changed = true
    }
    if (changed) await this.save()
  }

  async clear(): Promise<void> {
    this.entries = []
    await this.save()
  }

  save(): Promise<void> {
    clearTimeout(this.timer)
    const data = { version: 1, entries: this.entries, prices: this.prices }
    this.queue = this.queue.catch(() => undefined).then(() => writeJsonAtomic(this.file, data))
    return this.queue
  }
}
