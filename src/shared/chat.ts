// Chat đăng nhập: trang chat chính chủ của ChatGPT, Claude, Gemini, Grok, Muse nhúng trong app.
// Lấy từ AI Cartoon maker. Dùng chung cho tiến trình chính và giao diện, không phụ thuộc Electron.

export type VendorId = 'chatgpt' | 'claude' | 'gemini' | 'grok' | 'muse'

export interface Vendor {
  id: VendorId
  name: string
  homeUrl: string
  /** Vùng lưu phiên riêng trên máy; tiền tố persist: để tắt app mở lại vẫn còn đăng nhập. */
  partition: string
  /** Tên miền của chính hãng: cửa sổ bật lên tới đây được mở trong app. */
  siteDomains: string[]
}

export const VENDORS: readonly Vendor[] = [
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    homeUrl: 'https://chatgpt.com/',
    partition: 'persist:chat-chatgpt',
    siteDomains: ['chatgpt.com', 'openai.com']
  },
  {
    id: 'claude',
    name: 'Claude',
    homeUrl: 'https://claude.ai/new',
    partition: 'persist:chat-claude',
    siteDomains: ['claude.ai', 'claude.com', 'anthropic.com']
  },
  {
    id: 'gemini',
    name: 'Gemini',
    homeUrl: 'https://gemini.google.com/app',
    partition: 'persist:chat-gemini',
    siteDomains: ['gemini.google.com']
  },
  {
    // Bản 1.2.2: Grok (anh có tài khoản SuperGrok). Đăng nhập qua tài khoản xAI hoặc X.
    id: 'grok',
    name: 'Grok',
    homeUrl: 'https://grok.com/',
    partition: 'persist:chat-grok',
    siteDomains: ['grok.com', 'x.ai', 'x.com', 'twitter.com']
  },
  {
    // Bản 1.2.4: Muse, trợ lý AI của Meta (trang web muse.ai theo tin của Meta, 9/2026). Đăng nhập bằng tài khoản Meta.
    id: 'muse',
    name: 'Muse',
    homeUrl: 'https://muse.ai/',
    partition: 'persist:chat-muse',
    siteDomains: ['muse.ai', 'meta.ai', 'meta.com', 'facebook.com', 'instagram.com']
  }
]

export const VENDOR_IDS: readonly VendorId[] = VENDORS.map((v) => v.id)

export function isVendorId(value: unknown): value is VendorId {
  return typeof value === 'string' && (VENDOR_IDS as readonly string[]).includes(value)
}

export function getVendor(id: VendorId): Vendor {
  const vendor = VENDORS.find((v) => v.id === id)
  if (!vendor) throw new Error(`Không có hãng ${id}`)
  return vendor
}

/** Trang đăng nhập dùng chung (Google, Apple, Microsoft) hay mở bằng cửa sổ bật lên. */
export const SIGN_IN_DOMAINS: readonly string[] = ['accounts.google.com', 'appleid.apple.com', 'login.microsoftonline.com', 'login.live.com', 'auth.openai.com']

export function hostMatches(host: string, domain: string): boolean {
  const h = host.toLowerCase()
  const d = domain.toLowerCase()
  return h === d || h.endsWith(`.${d}`)
}

function parseUrl(url: string): URL | null {
  try {
    return new URL(url)
  } catch {
    return null
  }
}

export type NavDecision = 'allow' | 'external' | 'block'

/**
 * Điều hướng ngay trong khung chat: chỉ trang https. Trang http hoặc mailto
 * thì mở bằng chương trình mặc định của Windows, các loại khác chặn.
 */
export function decideNavigation(url: string): NavDecision {
  const u = parseUrl(url)
  if (!u) return 'block'
  if (u.protocol === 'https:') return 'allow'
  if (u.protocol === 'http:' || u.protocol === 'mailto:') return 'external'
  return 'block'
}

export type PopupDecision = 'popup' | 'external' | 'block'

/**
 * Trang chat xin mở cửa sổ mới: trang đăng nhập và trang của chính hãng mở
 * thành cửa sổ nhỏ trong app (cùng phiên), liên kết khác mở bằng trình duyệt.
 */
export function decidePopup(url: string, vendor: VendorId): PopupDecision {
  if (url === 'about:blank') return 'popup'
  const u = parseUrl(url)
  if (!u) return 'block'
  if (u.protocol === 'https:') {
    const domains = [...SIGN_IN_DOMAINS, ...getVendor(vendor).siteDomains]
    return domains.some((d) => hostMatches(u.hostname, d)) ? 'popup' : 'external'
  }
  if (u.protocol === 'http:' || u.protocol === 'mailto:') return 'external'
  return 'block'
}

/** Địa chỉ đưa ra trình duyệt ngoài: trang đang xem nếu là https, nếu không thì trang đầu của hãng. */
export function externalUrlFor(vendor: VendorId, currentUrl: string): string {
  const u = parseUrl(currentUrl)
  return u && u.protocol === 'https:' ? u.toString() : getVendor(vendor).homeUrl
}

export interface PaneRect {
  vendor: VendorId
  x: number
  y: number
  width: number
  height: number
}

/** Kiểm tra vị trí khung do giao diện gửi sang trước khi đặt khung chat lên đó. */
export function sanitizeRects(input: unknown): PaneRect[] {
  if (!Array.isArray(input)) return []
  const out: PaneRect[] = []
  for (const item of input.slice(0, 10)) {
    if (out.length >= VENDOR_IDS.length) break
    if (!item || typeof item !== 'object') continue
    const r = item as Record<string, unknown>
    if (!isVendorId(r.vendor) || out.some((o) => o.vendor === r.vendor)) continue
    const nums = [r.x, r.y, r.width, r.height]
    if (!nums.every((n) => typeof n === 'number' && Number.isFinite(n))) continue
    const [x, y, width, height] = (nums as number[]).map((n) => Math.round(n))
    if ((width as number) < 1 || (height as number) < 1) continue
    out.push({
      vendor: r.vendor,
      x: Math.max(0, x as number),
      y: Math.max(0, y as number),
      width: Math.min(width as number, 10000),
      height: Math.min(height as number, 10000)
    })
  }
  return out
}

export type ChatCommand = 'back' | 'forward' | 'reload' | 'home' | 'external'

export function isChatCommand(value: unknown): value is ChatCommand {
  return value === 'back' || value === 'forward' || value === 'reload' || value === 'home' || value === 'external'
}

export interface ChatViewState {
  vendor: VendorId
  url: string
  title: string
  loading: boolean
  canGoBack: boolean
  canGoForward: boolean
  /** Lỗi mở trang gần nhất, rỗng nếu trang mở được. */
  error: string
}

export function hostOf(url: string): string {
  return parseUrl(url)?.hostname ?? ''
}

// ---------- Đăng nhập bằng cookie (bản 1.2.4) ----------
// Khi trang đăng nhập chặn khung nhúng, anh dán cookie lấy từ trình duyệt của chính anh. App chỉ nhận cookie
// thuộc tên miền của hãng đó và ghi thẳng vào kho cookie của khung chat (mã hóa bằng tài khoản Windows).

export interface CookieSpec {
  /** Địa chỉ để trình duyệt gắn cookie, ví dụ https://muse.ai/ */
  url: string
  name: string
  value: string
  /** Có dấu chấm đầu khi cookie dùng cho cả tên miền con. */
  domain?: string
  path: string
  secure: boolean
  httpOnly: boolean
  expirationDate?: number
  sameSite?: 'unspecified' | 'no_restriction' | 'lax' | 'strict'
}

export interface CookieParse {
  cookies: CookieSpec[]
  /** Số cookie bị bỏ vì không thuộc hãng này hoặc hỏng. */
  skipped: number
  error?: string
}

export const COOKIE_INPUT_MAX = 200_000
const COOKIE_MAX = 300

function cleanSameSite(v: unknown): CookieSpec['sameSite'] {
  const t = typeof v === 'string' ? v.toLowerCase() : ''
  if (t === 'lax') return 'lax'
  if (t === 'strict') return 'strict'
  if (t === 'none' || t === 'no_restriction') return 'no_restriction'
  return undefined
}

function makeCookie(
  vendor: Vendor,
  raw: { name: unknown; value: unknown; domain?: unknown; path?: unknown; secure?: unknown; httpOnly?: unknown; expires?: unknown; sameSite?: unknown }
): CookieSpec | null {
  const name = typeof raw.name === 'string' ? raw.name.trim() : ''
  const value = typeof raw.value === 'string' ? raw.value.trim() : ''
  if (!name || name.length > 256 || value.length > 8192 || !/^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/.test(name) || /[\u0000-\u001f;]/.test(value)) return null
  const homeHost = new URL(vendor.homeUrl).hostname
  const dom = typeof raw.domain === 'string' && raw.domain.trim() ? raw.domain.trim().toLowerCase() : ''
  const host = (dom || homeHost).replace(/^\./, '')
  if (!/^[a-z0-9.-]+$/.test(host) || !vendor.siteDomains.some((d) => hostMatches(host, d))) return null
  const path = typeof raw.path === 'string' && raw.path.startsWith('/') ? raw.path.slice(0, 200) : '/'
  const exp = typeof raw.expires === 'number' && Number.isFinite(raw.expires) && raw.expires > 0 ? raw.expires : undefined
  const sameSite = cleanSameSite(raw.sameSite)
  const name2 = name
  return {
    url: `https://${host}${path}`,
    name: name2,
    value,
    ...(dom.startsWith('.') ? { domain: dom } : {}),
    path,
    // Cookie đăng nhập của các hãng đều là cookie an toàn (chỉ gửi qua https); tiền tố __Host- không được kèm domain.
    secure: raw.secure === false && !name2.startsWith('__Secure-') && !name2.startsWith('__Host-') ? false : true,
    httpOnly: raw.httpOnly === true,
    ...(exp ? { expirationDate: exp } : {}),
    ...(sameSite ? { sameSite } : {})
  }
}

/**
 * Đọc cookie anh dán: dạng JSON (xuất từ tiện ích Cookie-Editor, EditThisCookie), dạng cookies.txt (Netscape),
 * hoặc dạng tiêu đề "tên=giá trị; tên2=giá trị2". Chỉ giữ cookie thuộc tên miền của hãng.
 */
export function parseCookieInput(text: string, vendorId: VendorId): CookieParse {
  const vendor = getVendor(vendorId)
  const t = text.trim()
  if (!t) return { cookies: [], skipped: 0, error: 'Chưa dán cookie nào.' }
  if (t.length > COOKIE_INPUT_MAX) return { cookies: [], skipped: 0, error: 'Nội dung dán quá dài.' }
  const out: CookieSpec[] = []
  let skipped = 0
  const push = (c: CookieSpec | null): void => {
    if (!c || out.length >= COOKIE_MAX) {
      skipped++
      return
    }
    const i = out.findIndex((x) => x.name === c.name && x.url === c.url)
    if (i >= 0) out[i] = c
    else out.push(c)
  }
  if (t.startsWith('[') || t.startsWith('{')) {
    let data: unknown
    try {
      data = JSON.parse(t)
    } catch {
      return { cookies: [], skipped: 0, error: 'Không đọc được JSON. Anh chép lại toàn bộ phần xuất cookie.' }
    }
    const list = Array.isArray(data)
      ? data
      : data && typeof data === 'object' && Array.isArray((data as { cookies?: unknown }).cookies)
        ? (data as { cookies: unknown[] }).cookies
        : [data]
    for (const item of list) {
      const o = item !== null && typeof item === 'object' ? (item as Record<string, unknown>) : null
      if (!o) {
        skipped++
        continue
      }
      push(
        makeCookie(vendor, {
          name: o['name'],
          value: o['value'],
          domain: o['domain'],
          path: o['path'],
          secure: o['secure'],
          httpOnly: o['httpOnly'],
          expires: o['expirationDate'] ?? o['expires'],
          sameSite: o['sameSite']
        })
      )
    }
  } else if (/^\S+\t(TRUE|FALSE)\t/m.test(t) || t.startsWith('# Netscape')) {
    for (const line of t.split(/\r?\n/)) {
      const l = line.replace(/^#HttpOnly_/, 'HTTPONLY ')
      if (!l.trim() || (l.startsWith('#') && !l.startsWith('HTTPONLY'))) continue
      const http = l.startsWith('HTTPONLY ')
      const parts = (http ? l.slice(9) : l).split('\t')
      if (parts.length < 7) {
        skipped++
        continue
      }
      const [domain, , path, secure, expires, name, value] = parts
      push(
        makeCookie(vendor, {
          name,
          value,
          domain: domain!.startsWith('.') ? domain : `.${domain}`,
          path,
          secure: secure === 'TRUE',
          httpOnly: http,
          expires: Number(expires)
        })
      )
    }
  } else {
    for (const part of t.replace(/^cookie:\s*/i, '').split(/;\s*/)) {
      const eq = part.indexOf('=')
      if (eq <= 0) {
        if (part.trim()) skipped++
        continue
      }
      push(makeCookie(vendor, { name: part.slice(0, eq), value: part.slice(eq + 1), domain: `.${new URL(vendor.homeUrl).hostname.replace(/^www\./, '')}` }))
    }
  }
  if (!out.length) return { cookies: [], skipped, error: `Không có cookie nào thuộc ${vendor.name} (${vendor.siteDomains.join(', ')}).` }
  return { cookies: out, skipped }
}

export type CookieImportResult = { ok: true; count: number; skipped: number } | { ok: false; error: string }
