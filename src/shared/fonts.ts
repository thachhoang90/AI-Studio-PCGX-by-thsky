// Font chữ quy định cho tab Thiết kế (bản 1.2.2).
// Anh tải file font lên (ttf, otf, woff, woff2), app đọc tên font trong file, cho xem trước
// và khi bật công tắc "Chỉ sử dụng các bộ font chữ quy định" thì thêm ràng buộc vào mọi prompt thiết kế.
// AI tạo ảnh không nạp được file font: nó chỉ bám theo tên và kiểu chữ ghi trong prompt.
// Phần này không phụ thuộc Electron hay trình duyệt để chạy bài thử tự động.

import { unzlibSync } from 'fflate'

export type FontFormat = 'ttf' | 'otf' | 'woff' | 'woff2'
export type FontCategory = 'sans' | 'serif' | 'script' | 'display' | 'mono'
export type FontRole = 'tat-ca' | 'tieu-de' | 'noi-dung' | 'nhan'

export interface FontEntry {
  id: string
  /** Tên font (họ font) dùng trong prompt; lấy từ file, anh sửa được. */
  family: string
  fileName: string
  format: FontFormat
  size: number
  category: FontCategory
  role: FontRole
  addedAt: number
}

export const FONT_MAX_BYTES = 15 * 1024 * 1024
export const FONTS_MAX = 40
export const FAMILY_MAX = 60

export const FONT_CATEGORIES: readonly { id: FontCategory; label: string; en: string }[] = [
  { id: 'sans', label: 'Không chân', en: 'clean sans-serif' },
  { id: 'serif', label: 'Có chân', en: 'serif with classic strokes' },
  { id: 'script', label: 'Viết tay', en: 'handwritten script' },
  { id: 'display', label: 'Trang trí', en: 'decorative display' },
  { id: 'mono', label: 'Đơn cách', en: 'monospaced' }
]

export const FONT_ROLES: readonly { id: FontRole; label: string; en: string }[] = [
  { id: 'tat-ca', label: 'Mọi chỗ', en: 'any text' },
  { id: 'tieu-de', label: 'Tiêu đề', en: 'headlines and titles' },
  { id: 'noi-dung', label: 'Nội dung', en: 'body and secondary text' },
  { id: 'nhan', label: 'Điểm nhấn', en: 'accents, numbers and call-to-action' }
]

export const FONT_ACCEPT = '.ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2'

export function isFontCategory(v: unknown): v is FontCategory {
  return FONT_CATEGORIES.some((c) => c.id === v)
}

export function isFontRole(v: unknown): v is FontRole {
  return FONT_ROLES.some((r) => r.id === v)
}

export function isFontId(v: unknown): v is string {
  return typeof v === 'string' && /^font-[a-z0-9-]{4,40}$/.test(v)
}

/** Nhận dạng file font theo mấy byte đầu, không tin phần đuôi tên file. */
export function detectFormat(bytes: Uint8Array): FontFormat | null {
  if (bytes.length < 12) return null
  const tag = String.fromCharCode(bytes[0]!, bytes[1]!, bytes[2]!, bytes[3]!)
  if (tag === 'wOFF') return 'woff'
  if (tag === 'wOF2') return 'woff2'
  if (tag === 'OTTO') return 'otf'
  if (tag === 'true' || (bytes[0] === 0 && bytes[1] === 1 && bytes[2] === 0 && bytes[3] === 0)) return 'ttf'
  return null
}

function u16(b: Uint8Array, o: number): number {
  return ((b[o]! << 8) | b[o + 1]!) >>> 0
}

function u32(b: Uint8Array, o: number): number {
  return ((b[o]! << 24) | (b[o + 1]! << 16) | (b[o + 2]! << 8) | b[o + 3]!) >>> 0
}

/** Lấy bảng name của font: ttf, otf đọc thẳng; woff giải nén bảng đó; woff2 bỏ qua (nén brotli). */
function nameTable(bytes: Uint8Array, format: FontFormat): Uint8Array | null {
  if (format === 'ttf' || format === 'otf') {
    const n = u16(bytes, 4)
    for (let i = 0; i < n; i++) {
      const rec = 12 + i * 16
      if (rec + 16 > bytes.length) return null
      if (String.fromCharCode(...bytes.subarray(rec, rec + 4)) !== 'name') continue
      const off = u32(bytes, rec + 8)
      const len = u32(bytes, rec + 12)
      return off + len <= bytes.length ? bytes.subarray(off, off + len) : null
    }
    return null
  }
  if (format === 'woff') {
    const n = u16(bytes, 12)
    for (let i = 0; i < n; i++) {
      const rec = 44 + i * 20
      if (rec + 20 > bytes.length) return null
      if (String.fromCharCode(...bytes.subarray(rec, rec + 4)) !== 'name') continue
      const off = u32(bytes, rec + 4)
      const compLen = u32(bytes, rec + 8)
      const origLen = u32(bytes, rec + 12)
      if (off + compLen > bytes.length || origLen > 2_000_000) return null
      const raw = bytes.subarray(off, off + compLen)
      if (compLen === origLen) return raw
      try {
        return unzlibSync(raw)
      } catch {
        return null
      }
    }
  }
  return null
}

/** Tên họ font trong file (nameID 16 hoặc 1), hoặc rỗng nếu không đọc được. */
export function readFontFamily(bytes: Uint8Array): string {
  const format = detectFormat(bytes)
  if (!format) return ''
  const t = nameTable(bytes, format)
  if (!t || t.length < 6) return ''
  const count = u16(t, 2)
  const strOff = u16(t, 4)
  const found: Record<number, string> = {}
  for (let i = 0; i < count; i++) {
    const r = 6 + i * 12
    if (r + 12 > t.length) break
    const platform = u16(t, r)
    const encoding = u16(t, r + 2)
    const nameId = u16(t, r + 6)
    const len = u16(t, r + 8)
    const off = strOff + u16(t, r + 10)
    if ((nameId !== 1 && nameId !== 16) || off + len > t.length) continue
    const raw = t.subarray(off, off + len)
    let text = ''
    if (platform === 3 || platform === 0) {
      for (let k = 0; k + 1 < raw.length; k += 2) text += String.fromCharCode(u16(raw, k))
    } else if (platform === 1 && encoding === 0) {
      text = String.fromCharCode(...raw)
    } else continue
    if (!found[nameId] || platform === 3) found[nameId] = text
  }
  return cleanFamily(found[16] ?? found[1] ?? '') ?? ''
}

/** Tên font: bỏ ký tự lạ, gọn khoảng trắng, tối đa 60 ký tự. Dấu ngoặc kép bị bỏ vì tên nằm trong ngoặc của prompt. */
export function cleanFamily(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const s = raw
    .replace(/[\u0000-\u001f"<>\\`{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, FAMILY_MAX)
  return s.length ? s : null
}

/** Tên font đoán từ tên file khi file không ghi tên: bỏ đuôi, bỏ chữ chỉ độ đậm. */
export function familyFromFileName(fileName: string): string {
  const base = fileName.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_]+/g, ' ')
  const stripped = base.replace(/[- ]?(Regular|Bold|Italic|Medium|Light|Thin|Black|Heavy|SemiBold|ExtraBold|ExtraLight|Book|Variable|VF)+$/i, '')
  return cleanFamily(stripped || base) ?? 'Font chưa đặt tên'
}

/** Đoán kiểu chữ theo tên để gợi ý; anh đổi lại được. */
export function guessCategory(family: string): FontCategory {
  const f = family.toLowerCase()
  if (/(script|hand|brush|signature|calli|marker|pen|viết tay|thu phap)/.test(f)) return 'script'
  if (/(mono|code|courier|consol)/.test(f)) return 'mono'
  if (/(serif|times|garamond|playfair|merriweather|lora|baskerville|bodoni|georgia|didot|caslon)/.test(f) && !/sans/.test(f)) return 'serif'
  if (/(display|deco|poster|stencil|retro|grotesk display|black ops|bungee|lobster)/.test(f)) return 'display'
  return 'sans'
}

export function newFontId(): string {
  return `font-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

/** Đọc danh sách font đã lưu, bỏ qua mục hỏng. */
export function parseFontIndex(data: unknown): FontEntry[] {
  if (!Array.isArray(data)) return []
  const out: FontEntry[] = []
  for (const item of data.slice(0, FONTS_MAX)) {
    const o = item !== null && typeof item === 'object' ? (item as Record<string, unknown>) : null
    if (!o || !isFontId(o['id']) || out.some((x) => x.id === o['id'])) continue
    const family = cleanFamily(o['family'])
    const format = o['format']
    if (!family || !(format === 'ttf' || format === 'otf' || format === 'woff' || format === 'woff2')) continue
    out.push({
      id: o['id'],
      family,
      fileName: typeof o['fileName'] === 'string' ? o['fileName'].slice(0, 120) : `${family}.${format}`,
      format,
      size: typeof o['size'] === 'number' && o['size'] >= 0 ? o['size'] : 0,
      category: isFontCategory(o['category']) ? o['category'] : guessCategory(family),
      role: isFontRole(o['role']) ? o['role'] : 'tat-ca',
      addedAt: typeof o['addedAt'] === 'number' ? o['addedAt'] : 0
    })
  }
  return out
}

export interface FontPatch {
  family?: string
  category?: FontCategory
  role?: FontRole
}

export function cleanFontPatch(v: unknown): FontPatch | null {
  const o = v !== null && typeof v === 'object' ? (v as Record<string, unknown>) : null
  if (!o) return null
  const out: FontPatch = {}
  if (o['family'] !== undefined) {
    const f = cleanFamily(o['family'])
    if (!f) return null
    out.family = f
  }
  if (o['category'] !== undefined) {
    if (!isFontCategory(o['category'])) return null
    out.category = o['category']
  }
  if (o['role'] !== undefined) {
    if (!isFontRole(o['role'])) return null
    out.role = o['role']
  }
  return out
}

// ---------- Ràng buộc font trong prompt ----------

const ROLE_ORDER: FontRole[] = ['tieu-de', 'noi-dung', 'nhan', 'tat-ca']

function sorted(fonts: readonly FontEntry[]): FontEntry[] {
  return [...fonts].sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role))
}

/**
 * Đoạn ràng buộc thêm vào prompt khi công tắc bật. Rỗng nếu chưa có font nào.
 * lang 'en': cho yêu cầu gửi model (prompt thiết kế viết bằng tiếng Anh).
 * lang 'vi': cho mẫu lệnh chép vào trang chat ở chế độ Đăng nhập.
 */
export function fontRule(fonts: readonly FontEntry[], lang: 'en' | 'vi' = 'en'): string {
  if (!fonts.length) return ''
  const list = sorted(fonts)
  if (lang === 'vi') {
    const lines = list.map((f) => {
      const cat = FONT_CATEGORIES.find((c) => c.id === f.category)!
      const role = FONT_ROLES.find((r) => r.id === f.role)!
      return `- "${f.family}" (${cat.label.toLowerCase()}): dùng cho ${role.label.toLowerCase()}`
    })
    return [
      'Ràng buộc font chữ (bắt buộc): mọi chữ trong thiết kế chỉ được dùng các font sau, không dùng font nào khác:',
      ...lines,
      'Trong prompt tiếng Anh, ghi rõ tên font cho từng khối chữ (ví dụ: headline "KHAI TRƯƠNG" set in "' +
        list[0]!.family +
        '", bold) và tả kiểu chữ đó. Phần gợi ý kiểu chữ cũng chỉ nêu các font trên.'
    ].join('\n')
  }
  const lines = list.map((f) => {
    const cat = FONT_CATEGORIES.find((c) => c.id === f.category)!
    const role = FONT_ROLES.find((r) => r.id === f.role)!
    return `- "${f.family}" (${cat.en}): use for ${role.en}`
  })
  return [
    'TYPOGRAPHY CONSTRAINT (mandatory): every piece of text in the design must use ONLY these fonts, no other typeface:',
    ...lines,
    `In the prompt, name the font for each text block (for example: headline "KHAI TRƯƠNG" set in "${list[0]!.family}", bold) and describe its letterforms so an image model can match it.`,
    'Any font or typography suggestion you write (including Vietnamese fields) must only mention these fonts. If a text block seems to need another style, use the closest font from this list.'
  ].join('\n')
}

/** Dòng ngắn thêm vào prompt tạo ảnh khi prompt chưa nhắc tới font quy định nào. */
export function fontImageSuffix(fonts: readonly FontEntry[], prompt: string): string {
  if (!fonts.length) return ''
  const lower = prompt.toLowerCase()
  if (fonts.some((f) => lower.includes(f.family.toLowerCase()))) return ''
  const list = sorted(fonts)
    .map((f) => `"${f.family}" (${FONT_CATEGORIES.find((c) => c.id === f.category)!.en})`)
    .join(', ')
  return `Typography: all text uses only these fonts: ${list}.`
}

/** Tên dùng với FontFace để xem trước, không đụng font của hệ thống. */
export function previewFamily(id: string): string {
  return `pcgx-${id}`
}

// ---------- Kho font dùng chung cho app Windows và bản web ----------

export interface FontBackend {
  readIndex: () => Promise<unknown>
  writeIndex: (entries: FontEntry[]) => Promise<void>
  readFile: (id: string, format: FontFormat) => Promise<Uint8Array | null>
  writeFile: (id: string, format: FontFormat, bytes: Uint8Array) => Promise<void>
  deleteFile: (id: string, format: FontFormat) => Promise<void>
}

export type FontAddResult = { ok: true; entry: FontEntry } | { ok: false; error: string }
export type FontAck = { ok: true } | { ok: false; error: string }

export class FontLibrary {
  private chain: Promise<unknown> = Promise.resolve()

  constructor(private readonly backend: FontBackend) {}

  /** Chạy lần lượt để hai lần tải lên cùng lúc không ghi đè danh sách của nhau. */
  private queue<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.chain.then(fn, fn)
    this.chain = next.catch(() => undefined)
    return next
  }

  list(): Promise<FontEntry[]> {
    return this.backend.readIndex().then(parseFontIndex)
  }

  add(fileName: string, bytes: Uint8Array): Promise<FontAddResult> {
    return this.queue(async () => {
      if (bytes.length > FONT_MAX_BYTES) return { ok: false as const, error: `File ${fileName} lớn quá 15 MB.` }
      const format = detectFormat(bytes)
      if (!format) return { ok: false as const, error: `${fileName} không phải file font TTF, OTF, WOFF hay WOFF2 (bộ font .ttc chưa hỗ trợ).` }
      const list = await this.list()
      if (list.length >= FONTS_MAX) return { ok: false as const, error: `Đã có ${FONTS_MAX} font, anh xóa bớt rồi tải thêm.` }
      const family = readFontFamily(bytes) || familyFromFileName(fileName)
      const cleanName = fileName.replace(/[\u0000-\u001f<>\\/:*?"|]/g, '').slice(0, 120) || `${family}.${format}`
      const dup = list.find((f) => f.family.toLowerCase() === family.toLowerCase() && f.size === bytes.length)
      if (dup) return { ok: true as const, entry: dup }
      const entry: FontEntry = {
        id: newFontId(),
        family,
        fileName: cleanName,
        format,
        size: bytes.length,
        category: guessCategory(family),
        role: 'tat-ca',
        addedAt: Date.now()
      }
      await this.backend.writeFile(entry.id, format, bytes)
      await this.backend.writeIndex([...list, entry])
      return { ok: true as const, entry }
    })
  }

  update(id: string, patch: FontPatch): Promise<FontAck> {
    return this.queue(async () => {
      const list = await this.list()
      const i = list.findIndex((f) => f.id === id)
      if (i < 0) return { ok: false as const, error: 'Không thấy font này.' }
      list[i] = { ...list[i]!, ...patch }
      await this.backend.writeIndex(list)
      return { ok: true as const }
    })
  }

  remove(id: string): Promise<FontAck> {
    return this.queue(async () => {
      const list = await this.list()
      const f = list.find((x) => x.id === id)
      if (!f) return { ok: true as const }
      await this.backend.writeIndex(list.filter((x) => x.id !== id))
      await this.backend.deleteFile(id, f.format)
      return { ok: true as const }
    })
  }

  async data(id: string): Promise<Uint8Array | null> {
    const f = (await this.list()).find((x) => x.id === id)
    return f ? this.backend.readFile(id, f.format) : null
  }
}
