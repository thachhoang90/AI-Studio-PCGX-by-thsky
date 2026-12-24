// Sổ chi phí (giai đoạn 3): ghi số token và số ảnh mỗi lần gọi API, tính tiền theo bảng giá anh nhập.
// Không phụ thuộc Electron.

export interface Usage {
  input: number
  output: number
  /** true nếu bên kia không báo số token, app tự ước theo độ dài chữ. */
  estimated: boolean
}

export interface LedgerEntry {
  at: number
  conn: string
  model: string
  /** kich_ban, chuan_hoa, code, tao_anh, thu_nhanh. */
  task: string
  input: number
  output: number
  images: number
  estimated: boolean
}

/** Giá theo USD: mỗi 1 triệu token vào, mỗi 1 triệu token ra, và mỗi ảnh (nếu hãng tính theo ảnh). */
export interface ModelPrice {
  input: number
  output: number
  image: number
  /** Giá lấy từ danh sách model của bên cung cấp (anh nên kiểm lại) hay anh tự nhập. */
  source: 'auto' | 'manual'
}

export type PriceTable = Record<string, ModelPrice>

export const LEDGER_MAX = 20_000

function asObject(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null
}

function num(v: unknown): number | null {
  const n = typeof v === 'string' ? Number(v) : v
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null
}

/** Ước số token khi bên kia không báo: khoảng 3 ký tự một token (tiếng Việt có dấu tốn token hơn tiếng Anh). */
export function estimateTokens(chars: number): number {
  return Math.ceil(chars / 3)
}

/** Đọc số token trong câu trả lời (gửi một lần, hoặc mẩu cuối của câu trả lời hiện dần). */
export function parseUsage(compat: 'openai' | 'anthropic' | 'gemini', data: unknown): { input?: number; output?: number } {
  const root = asObject(data)
  if (!root) return {}
  if (compat === 'gemini') {
    const u = asObject(root['usageMetadata'])
    const input = num(u?.['promptTokenCount'])
    const output = num(u?.['candidatesTokenCount'])
    const thoughts = num(u?.['thoughtsTokenCount']) ?? 0
    return { ...(input !== null ? { input } : {}), ...(output !== null ? { output: output + thoughts } : {}) }
  }
  if (compat === 'anthropic') {
    const u = asObject(root['usage']) ?? asObject(asObject(root['message'])?.['usage'])
    const input = num(u?.['input_tokens'])
    const cacheIn = (num(u?.['cache_creation_input_tokens']) ?? 0) + (num(u?.['cache_read_input_tokens']) ?? 0)
    const output = num(u?.['output_tokens'])
    return { ...(input !== null ? { input: input + cacheIn } : {}), ...(output !== null ? { output } : {}) }
  }
  const u = asObject(root['usage'])
  const input = num(u?.['prompt_tokens'] ?? u?.['input_tokens'])
  const output = num(u?.['completion_tokens'] ?? u?.['output_tokens'])
  return { ...(input !== null ? { input } : {}), ...(output !== null ? { output } : {}) }
}

/**
 * Đọc giá trong danh sách model nếu bên cung cấp có ghi (mỗi bên ghi một kiểu).
 * Số rất nhỏ (dưới 0,01) coi là giá mỗi token, đổi ra giá mỗi 1 triệu token.
 */
export function parseModelPrice(model: unknown): { input: number; output: number } | null {
  const m = asObject(model)
  if (!m) return null
  const p = asObject(m['pricing']) ?? asObject(m['price']) ?? m
  const pick = (re: RegExp): number | null => {
    for (const [k, v] of Object.entries(p))
      if (re.test(k)) {
        const n = num(v)
        if (n !== null) return n
      }
    return null
  }
  let input = pick(/^(input|prompt)(_price|_cost|_per_1m|_usd)?$|^input_price_per/i)
  let output = pick(/^(output|completion)(_price|_cost|_per_1m|_usd)?$|^output_price_per/i)
  if (input === null || output === null) return null
  if (input > 0 && input < 0.01) input *= 1_000_000
  if (output > 0 && output < 0.01) output *= 1_000_000
  if (input > 10_000 || output > 10_000) return null
  return { input: Math.round(input * 1e6) / 1e6, output: Math.round(output * 1e6) / 1e6 }
}

export function priceKey(conn: string, model: string): string {
  return `${conn}|${model}`
}

/** Tiền của một lượt; null khi chưa có giá model đó. */
export function entryCost(e: LedgerEntry, prices: PriceTable): number | null {
  const p = prices[priceKey(e.conn, e.model)]
  if (!p) return null
  return (e.input * p.input + e.output * p.output) / 1_000_000 + e.images * p.image
}

export interface CostRow {
  /** yyyy-mm-dd hoặc yyyy-mm theo giờ máy. */
  key: string
  calls: number
  input: number
  output: number
  images: number
  cost: number
  /** Có lượt chưa có giá, nên tổng tiền thấp hơn thực tế. */
  missingPrice: boolean
  estimated: boolean
}

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

export function dayKey(ms: number): string {
  const d = new Date(ms)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function monthKey(ms: number): string {
  return dayKey(ms).slice(0, 7)
}

/** Gộp sổ theo ngày hoặc tháng, mới nhất trước. */
export function aggregate(entries: readonly LedgerEntry[], prices: PriceTable, by: 'day' | 'month'): CostRow[] {
  const rows = new Map<string, CostRow>()
  for (const e of entries) {
    const key = by === 'day' ? dayKey(e.at) : monthKey(e.at)
    const r = rows.get(key) ?? { key, calls: 0, input: 0, output: 0, images: 0, cost: 0, missingPrice: false, estimated: false }
    r.calls += 1
    r.input += e.input
    r.output += e.output
    r.images += e.images
    const c = entryCost(e, prices)
    if (c === null) r.missingPrice = true
    else r.cost += c
    if (e.estimated) r.estimated = true
    rows.set(key, r)
  }
  return [...rows.values()].sort((a, b) => b.key.localeCompare(a.key))
}

/** Gộp theo model trong một khoảng (ví dụ tháng này), để biết model nào tốn nhất. */
export function byModel(entries: readonly LedgerEntry[], prices: PriceTable): (CostRow & { conn: string; model: string })[] {
  const rows = new Map<string, CostRow & { conn: string; model: string }>()
  for (const e of entries) {
    const key = priceKey(e.conn, e.model)
    const r = rows.get(key) ?? { key, conn: e.conn, model: e.model, calls: 0, input: 0, output: 0, images: 0, cost: 0, missingPrice: false, estimated: false }
    r.calls += 1
    r.input += e.input
    r.output += e.output
    r.images += e.images
    const c = entryCost(e, prices)
    if (c === null) r.missingPrice = true
    else r.cost += c
    if (e.estimated) r.estimated = true
    rows.set(key, r)
  }
  return [...rows.values()].sort((a, b) => b.cost - a.cost || b.calls - a.calls)
}

export function cleanLedgerEntry(v: unknown): LedgerEntry | null {
  const o = asObject(v)
  if (!o) return null
  const at = num(o['at'])
  if (at === null || typeof o['conn'] !== 'string' || typeof o['model'] !== 'string' || typeof o['task'] !== 'string') return null
  return {
    at,
    conn: o['conn'].slice(0, 60),
    model: o['model'].slice(0, 120),
    task: o['task'].slice(0, 20),
    input: Math.round(num(o['input']) ?? 0),
    output: Math.round(num(o['output']) ?? 0),
    images: Math.round(num(o['images']) ?? 0),
    estimated: o['estimated'] === true
  }
}

export function cleanPrice(v: unknown): ModelPrice | null {
  const o = asObject(v)
  if (!o) return null
  const input = num(o['input'])
  const output = num(o['output'])
  const image = num(o['image']) ?? 0
  if (input === null || output === null || input > 10_000 || output > 10_000 || image > 1000) return null
  return { input, output, image, source: o['source'] === 'auto' ? 'auto' : 'manual' }
}

export function formatUsd(n: number): string {
  if (n === 0) return '$0'
  if (n < 0.01) return `$${n.toFixed(4)}`
  return `$${n.toFixed(2)}`
}

// ---------- Token theo nền tảng (khung nhỏ ở thanh bên trái, bản 1.2.2) ----------

export interface PlatformUsage {
  id: string
  label: string
  color: string
  tokens: number
  calls: number
  images: number
}

const PLATFORMS: readonly { id: string; label: string; color: string; test: RegExp }[] = [
  { id: 'gpt', label: 'GPT', color: '#10a37f', test: /^(gpt|o\d|chatgpt|openai|text-|davinci)/i },
  { id: 'claude', label: 'Claude', color: '#d97757', test: /claude|anthropic/i },
  { id: 'gemini', label: 'Gemini', color: '#4285f4', test: /gemini|imagen|gemma/i },
  { id: 'deepseek', label: 'DeepSeek', color: '#6366f1', test: /deepseek/i },
  { id: 'muse', label: 'Muse', color: '#ec4899', test: /muse|llama/i },
  { id: 'grok', label: 'Grok', color: '#e2e8f0', test: /grok/i },
  { id: 'glm', label: 'GLM', color: '#0ea5e9', test: /glm|zhipu/i },
  { id: 'qwen', label: 'Qwen', color: '#a855f7', test: /qwen/i }
]

/** Nền tảng của một model, đoán theo tên model (tên có thể kèm tiền tố như openai/ hay models/). */
export function platformOf(model: string): { id: string; label: string; color: string } {
  const name = model.replace(/^(models|openai|anthropic|google)\//i, '')
  const p = PLATFORMS.find((x) => x.test.test(name))
  return p ? { id: p.id, label: p.label, color: p.color } : { id: 'khac', label: 'Khác', color: '#64748b' }
}

/** Gom token (vào + ra), số lượt gọi và số ảnh theo nền tảng, nhiều nhất trước. */
export function usageByPlatform(entries: readonly LedgerEntry[]): PlatformUsage[] {
  const map = new Map<string, PlatformUsage>()
  for (const e of entries) {
    const p = platformOf(e.model)
    const row = map.get(p.id) ?? { ...p, tokens: 0, calls: 0, images: 0 }
    row.tokens += e.input + e.output
    row.calls += 1
    row.images += e.images
    map.set(p.id, row)
  }
  return [...map.values()].sort((a, b) => b.tokens - a.tokens || b.calls - a.calls)
}

/** 293K, 1,2M: số token gọn cho thanh bên. */
export function compactTokens(n: number): string {
  if (n < 1000) return String(Math.round(n))
  if (n < 1_000_000) return `${Math.round(n / 1000)}K`
  return `${(n / 1_000_000).toFixed(1).replace('.', ',')}M`
}
