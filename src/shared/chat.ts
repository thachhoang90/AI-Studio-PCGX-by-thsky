// Chat đăng nhập: trang chat chính chủ của ChatGPT, Claude, Gemini, Grok nhúng trong app.
// Lấy từ AI Cartoon maker. Dùng chung cho tiến trình chính và giao diện, không phụ thuộc Electron.

export type VendorId = 'chatgpt' | 'claude' | 'gemini' | 'grok'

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
export const SIGN_IN_DOMAINS: readonly string[] = [
  'accounts.google.com',
  'appleid.apple.com',
  'login.microsoftonline.com',
  'login.live.com',
  'auth.openai.com'
]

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
