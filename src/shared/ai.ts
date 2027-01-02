// Kết nối API: 5 hãng chính thức và các bên trung gian (như KingOfAPI).
// Phần này chỉ dựng yêu cầu HTTP và đọc kết quả, không gửi gì và không phụ thuộc Electron,
// để chạy bài thử tự động. Việc gửi nằm ở tiến trình chính (src/main/aiClient.ts).

/** Kiểu API: OpenAI (chat/completions), Anthropic (messages) hoặc Gemini (generateContent). */
export type Compat = 'openai' | 'anthropic' | 'gemini'
export type RelayCompat = 'openai' | 'anthropic'

export interface Connection {
  /** openai, anthropic, google, hoặc relay-... cho bên trung gian. */
  id: string
  name: string
  kind: 'official' | 'relay'
  compat: Compat
  /** Địa chỉ gốc, không có dấu / ở cuối. */
  baseUrl: string
  /** Trang lấy khóa, chỉ để hiển thị. */
  keyPage: string
  keyHint: string
}

export const OFFICIAL: readonly Connection[] = [
  {
    id: 'openai',
    name: 'OpenAI (ChatGPT)',
    kind: 'official',
    compat: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    keyPage: 'https://platform.openai.com/api-keys',
    keyHint: 'sk-...'
  },
  {
    id: 'anthropic',
    name: 'Anthropic (Claude)',
    kind: 'official',
    compat: 'anthropic',
    baseUrl: 'https://api.anthropic.com',
    keyPage: 'https://console.anthropic.com/settings/keys',
    keyHint: 'sk-ant-...'
  },
  {
    id: 'google',
    name: 'Google (Gemini)',
    kind: 'official',
    compat: 'gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    keyPage: 'https://aistudio.google.com/apikey',
    keyHint: 'AIza...'
  },
  {
    // Bản 1.2.2: Grok của xAI, kiểu API giống OpenAI. Để trống khóa nếu chưa có.
    id: 'xai',
    name: 'xAI (Grok)',
    kind: 'official',
    compat: 'openai',
    baseUrl: 'https://api.x.ai/v1',
    keyPage: 'https://console.x.ai',
    keyHint: 'xai-...'
  },
  {
    // Bản 1.2.4: Muse của Meta qua Meta Model API (tài liệu dev.meta.ai, kiểm ngày 24/12/2026): kiểu OpenAI,
    // địa chỉ https://api.meta.ai/v1, model như muse-spark-1.3. Để trống khóa nếu chưa có.
    id: 'meta',
    name: 'Meta (Muse)',
    kind: 'official',
    compat: 'openai',
    baseUrl: 'https://api.meta.ai/v1',
    keyPage: 'https://dev.meta.ai/',
    keyHint: 'khóa từ dev.meta.ai'
  }
]

export const OFFICIAL_IDS: readonly string[] = OFFICIAL.map((c) => c.id)

/** Bên trung gian anh tự thêm. Chỉ có tên, kiểu API và địa chỉ; khóa lưu riêng, đã mã hóa. */
export interface RelayConfig {
  id: string
  name: string
  compat: RelayCompat
  baseUrl: string
}

export const KINGOFAPI_ID = 'relay-kingofapi'

/** Địa chỉ KingOfAPI ghi trên trang hướng dẫn của họ (kiểm ngày 21/12/2026). */
export const KINGOFAPI_URLS: Record<RelayCompat, readonly { label: string; url: string }[]> = {
  openai: [
    { label: 'Quốc tế', url: 'https://kingofapi.store/v1' },
    { label: 'Việt Nam', url: 'https://api.kingofapi.store/v1' }
  ],
  anthropic: [
    { label: 'Quốc tế', url: 'https://kingofapi.store' },
    { label: 'Việt Nam', url: 'https://api.kingofapi.store' }
  ]
}

export function kingOfApiPreset(): RelayConfig {
  return { id: KINGOFAPI_ID, name: 'KingOfAPI', compat: 'openai', baseUrl: KINGOFAPI_URLS.openai[0]!.url }
}

export const MAX_RELAYS = 8
export const KEY_MAX = 300
export const MODEL_MAX = 120
export const NAME_MAX = 40
export const PROMPT_MAX = 100_000
export const SYSTEM_MAX = 20_000

export function relayToConnection(r: RelayConfig): Connection {
  return {
    id: r.id,
    name: r.name,
    kind: 'relay',
    compat: r.compat,
    baseUrl: r.baseUrl,
    keyPage: r.id === KINGOFAPI_ID ? 'https://kingofapi.store' : '',
    keyHint: 'sk-...'
  }
}

export function allConnections(relays: readonly RelayConfig[]): Connection[] {
  return [...OFFICIAL, ...relays.map(relayToConnection)]
}

/** Kiểm tra khóa trước khi lưu: không rỗng, không có dấu cách hay ký tự lạ. */
export function cleanKey(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const key = raw.trim()
  if (key.length < 8 || key.length > KEY_MAX) return null
  if (!/^[\x21-\x7e]+$/.test(key)) return null
  return key
}

export function isModelName(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= MODEL_MAX && /^[A-Za-z0-9._:/@-]+$/.test(value)
}

/** Chỉ hiện 4 ký tự cuối của khóa. */
export function keyTail(key: string): string {
  return key.slice(-4)
}

export function cleanName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const name = raw.replace(/\s+/g, ' ').trim()
  if (name.length === 0 || name.length > NAME_MAX) return null
  if (/[<>\\]/.test(name)) return null
  return name
}

/**
 * Địa chỉ gốc của bên trung gian: chỉ https, không kèm tên đăng nhập, mật khẩu,
 * dấu ? hay #. Bỏ dấu / ở cuối.
 */
export function cleanBaseUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const text = raw.trim()
  if (text.length === 0 || text.length > 200) return null
  let u: URL
  try {
    u = new URL(text)
  } catch {
    return null
  }
  if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash) return null
  if (!u.hostname.includes('.')) return null
  return `${u.origin}${u.pathname}`.replace(/\/+$/, '')
}

export function isRelayCompat(v: unknown): v is RelayCompat {
  return v === 'openai' || v === 'anthropic'
}

/** Mã cho bên trung gian mới: relay- và tên viết thường không dấu, thêm số nếu trùng. */
export function makeRelayId(name: string, taken: readonly string[]): string {
  const slug =
    name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/gi, 'd')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 24) || 'trung-gian'
  let id = `relay-${slug}`
  let n = 2
  while (taken.includes(id) || OFFICIAL_IDS.includes(id)) id = `relay-${slug}-${n++}`
  return id
}

// ---------- Dựng yêu cầu HTTP ----------

export interface HttpRequest {
  url: string
  method: 'GET' | 'POST'
  headers: Record<string, string>
  body?: string
}

export const IMAGE_MEDIA_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
export type ImageMediaType = (typeof IMAGE_MEDIA_TYPES)[number]

/** Ảnh gửi kèm (đã thu nhỏ ở giao diện), base64 không kèm tiền tố data:. */
export interface AskImage {
  mediaType: ImageMediaType
  data: string
}

export interface ChatMessage {
  role: 'user' | 'assistant'
  text: string
  images?: AskImage[]
}

export interface AskRequest {
  /** Câu hỏi một lượt. Dùng messages khi cần nhiều lượt (sửa qua trò chuyện). */
  prompt?: string
  messages?: ChatMessage[]
  system?: string
  /** Trần độ dài câu trả lời (token). Bên trung gian giữ tiền theo trần này nên luôn đặt. */
  maxTokens?: number
}

export const IMAGES_MAX = 4
export const IMAGE_B64_MAX = 4_000_000
export const MESSAGES_MAX = 40
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/

export function messagesOf(req: AskRequest): ChatMessage[] {
  return req.messages ?? [{ role: 'user', text: req.prompt ?? '' }]
}

/** Kiểm tra yêu cầu từ giao diện trước khi gửi. Trả về bản đã làm sạch, hoặc câu báo lỗi. */
export function cleanAskRequest(value: unknown): AskRequest | string {
  const r = value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : null
  if (!r) return 'Yêu cầu không hợp lệ.'
  const system = r['system']
  if (system !== undefined && (typeof system !== 'string' || system.length > SYSTEM_MAX)) return 'Phần hướng dẫn quá dài.'
  const maxTokens = r['maxTokens']
  if (maxTokens !== undefined && (typeof maxTokens !== 'number' || !Number.isInteger(maxTokens) || maxTokens < 16 || maxTokens > 32_000)) {
    return 'Trần token không hợp lệ.'
  }
  const raw = Array.isArray(r['messages']) ? r['messages'] : typeof r['prompt'] === 'string' ? [{ role: 'user', text: r['prompt'] }] : null
  if (!raw || raw.length === 0 || raw.length > MESSAGES_MAX) return 'Chưa có nội dung để gửi.'
  const messages: ChatMessage[] = []
  let total = 0
  for (const item of raw) {
    const m = item !== null && typeof item === 'object' ? (item as Record<string, unknown>) : null
    if (!m || (m['role'] !== 'user' && m['role'] !== 'assistant') || typeof m['text'] !== 'string') return 'Tin nhắn không hợp lệ.'
    total += m['text'].length
    const images: AskImage[] = []
    if (m['images'] !== undefined) {
      if (!Array.isArray(m['images']) || m['images'].length > IMAGES_MAX) return 'Quá nhiều ảnh gửi kèm.'
      for (const im of m['images']) {
        const o = im !== null && typeof im === 'object' ? (im as Record<string, unknown>) : {}
        const data = o['data']
        if (!(IMAGE_MEDIA_TYPES as readonly unknown[]).includes(o['mediaType'])) return 'Ảnh phải là JPG, PNG hoặc WebP.'
        if (typeof data !== 'string' || data.length === 0 || data.length > IMAGE_B64_MAX || data.length % 4 !== 0 || !BASE64.test(data)) {
          return 'Ảnh gửi kèm hỏng hoặc quá lớn.'
        }
        images.push({ mediaType: o['mediaType'] as ImageMediaType, data })
      }
    }
    messages.push(images.length ? { role: m['role'], text: m['text'], images } : { role: m['role'], text: m['text'] })
  }
  if (total > PROMPT_MAX) return 'Nội dung gửi đi quá dài.'
  if (messages[messages.length - 1]!.role !== 'user') return 'Tin cuối phải là của anh.'
  if (!messages.some((m) => m.text.trim() || m.images?.length)) return 'Câu hỏi đang trống.'
  return { messages, ...(typeof system === 'string' && system ? { system } : {}), ...(typeof maxTokens === 'number' ? { maxTokens } : {}) }
}

const ANTHROPIC_VERSION = '2023-06-01'

/** Địa chỉ gốc kiểu Anthropic có thể ghi kèm /v1 hoặc không; app tự thêm cho đúng. */
function anthropicV1(baseUrl: string): string {
  return /\/v1$/.test(baseUrl) ? baseUrl : `${baseUrl}/v1`
}

export function buildListModels(conn: Connection, key: string): HttpRequest {
  switch (conn.compat) {
    case 'openai':
      return { url: `${conn.baseUrl}/models`, method: 'GET', headers: { Authorization: `Bearer ${key}` } }
    case 'anthropic':
      return {
        url: `${anthropicV1(conn.baseUrl)}/models?limit=100`,
        method: 'GET',
        headers: { 'x-api-key': key, 'anthropic-version': ANTHROPIC_VERSION }
      }
    case 'gemini':
      return { url: `${conn.baseUrl}/models?pageSize=200`, method: 'GET', headers: { 'x-goog-api-key': key } }
  }
}

/** stream: true thì xin câu trả lời hiện dần (dạng server-sent events). */
export function buildAsk(conn: Connection, key: string, model: string, req: AskRequest, stream = false): HttpRequest {
  const json = { 'content-type': 'application/json' }
  const maxTokens = req.maxTokens ?? 4096
  const messages = messagesOf(req)
  switch (conn.compat) {
    case 'openai': {
      const out: { role: string; content: unknown }[] = []
      if (req.system) out.push({ role: 'system', content: req.system })
      for (const m of messages) {
        out.push({
          role: m.role,
          content: m.images?.length
            ? [...m.images.map((im) => ({ type: 'image_url', image_url: { url: `data:${im.mediaType};base64,${im.data}` } })), { type: 'text', text: m.text }]
            : m.text
        })
      }
      // OpenAI chính thức dùng max_completion_tokens; xAI và bên trung gian quen với max_tokens.
      const isOpenAi = conn.id === 'openai'
      const limit = isOpenAi ? { max_completion_tokens: maxTokens } : { max_tokens: maxTokens }
      return {
        url: `${conn.baseUrl}/chat/completions`,
        method: 'POST',
        headers: { ...json, Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model,
          messages: out,
          ...limit,
          ...(stream ? { stream: true } : {}),
          // Xin số token ở mẩu cuối để ghi sổ chi phí; chỉ gửi cho OpenAI và xAI, các bên khác có thể không nhận ô này.
          ...(stream && (conn.id === 'openai' || conn.id === 'xai') ? { stream_options: { include_usage: true } } : {})
        })
      }
    }
    case 'anthropic':
      return {
        url: `${anthropicV1(conn.baseUrl)}/messages`,
        method: 'POST',
        headers: { ...json, 'x-api-key': key, 'anthropic-version': ANTHROPIC_VERSION },
        body: JSON.stringify({
          model,
          max_tokens: maxTokens,
          ...(req.system ? { system: req.system } : {}),
          ...(stream ? { stream: true } : {}),
          messages: messages.map((m) => ({
            role: m.role,
            content: m.images?.length
              ? [
                  ...m.images.map((im) => ({ type: 'image', source: { type: 'base64', media_type: im.mediaType, data: im.data } })),
                  { type: 'text', text: m.text }
                ]
              : m.text
          }))
        })
      }
    case 'gemini':
      return {
        url: `${conn.baseUrl}/models/${encodeURIComponent(model)}:${stream ? 'streamGenerateContent?alt=sse' : 'generateContent'}`,
        method: 'POST',
        headers: { ...json, 'x-goog-api-key': key },
        body: JSON.stringify({
          ...(req.system ? { systemInstruction: { parts: [{ text: req.system }] } } : {}),
          contents: messages.map((m) => ({
            role: m.role === 'assistant' ? 'model' : 'user',
            parts: [...(m.images ?? []).map((im) => ({ inline_data: { mime_type: im.mediaType, data: im.data } })), { text: m.text }]
          })),
          generationConfig: { maxOutputTokens: maxTokens }
        })
      }
  }
}

// ---------- Câu trả lời hiện dần ----------

/** Tách luồng server-sent events thành từng khối dữ liệu (dòng data:). */
export class SseParser {
  private buffer = ''

  push(chunk: string): string[] {
    this.buffer += chunk.replace(/\r\n?/g, '\n')
    const out: string[] = []
    let idx: number
    while ((idx = this.buffer.indexOf('\n\n')) !== -1) {
      const block = this.buffer.slice(0, idx)
      this.buffer = this.buffer.slice(idx + 2)
      const data = block
        .split('\n')
        .filter((l) => l.startsWith('data:'))
        .map((l) => l.slice(5).replace(/^ /, ''))
        .join('\n')
      if (data) out.push(data)
    }
    return out
  }

  /** Phần còn lại khi luồng đóng mà không có dòng trống cuối. */
  flush(): string[] {
    const rest = this.buffer
    this.buffer = ''
    return rest.trim() ? this.push(`${rest}\n\n`) : []
  }
}

export interface StreamPiece {
  text?: string
  /** Câu trả lời bị cắt vì chạm trần token. */
  truncated?: boolean
  error?: string
}

/** Đọc một khối dữ liệu của luồng theo kiểu API. */
export function parseStreamData(conn: Connection, data: string): StreamPiece {
  if (data === '[DONE]') return {}
  let obj: Record<string, unknown> | null
  try {
    obj = asObject(JSON.parse(data))
  } catch {
    return {}
  }
  if (!obj) return {}
  const err = asObject(obj['error'])
  if (err || obj['type'] === 'error') {
    const msg = typeof err?.['message'] === 'string' ? err['message'].slice(0, 300) : 'lỗi không rõ'
    return { error: `${conn.name} báo lỗi giữa chừng: ${msg}` }
  }
  switch (conn.compat) {
    case 'openai': {
      const choice = asObject(asArray(obj['choices'])[0])
      const delta = asObject(choice?.['delta'])
      const text = typeof delta?.['content'] === 'string' ? delta['content'] : undefined
      return { ...(text ? { text } : {}), ...(choice?.['finish_reason'] === 'length' ? { truncated: true } : {}) }
    }
    case 'anthropic': {
      if (obj['type'] === 'content_block_delta') {
        const delta = asObject(obj['delta'])
        return delta?.['type'] === 'text_delta' && typeof delta['text'] === 'string' ? { text: delta['text'] } : {}
      }
      if (obj['type'] === 'message_delta') {
        const reason = asObject(obj['delta'])?.['stop_reason']
        if (reason === 'max_tokens') return { truncated: true }
        if (reason === 'refusal') return { error: 'Model từ chối trả lời câu này.' }
      }
      return {}
    }
    case 'gemini': {
      const blocked = asObject(obj['promptFeedback'])?.['blockReason']
      if (typeof blocked === 'string') return { error: `Gemini chặn câu hỏi (${blocked}).` }
      const cand = asObject(asArray(obj['candidates'])[0])
      const text = asArray(asObject(cand?.['content'])?.['parts'])
        .map((p) => asObject(p))
        .filter((p) => typeof p?.['text'] === 'string' && p['thought'] !== true)
        .map((p) => p!['text'] as string)
        .join('')
      return { ...(text ? { text } : {}), ...(cand?.['finishReason'] === 'MAX_TOKENS' ? { truncated: true } : {}) }
    }
  }
}

// ---------- Đọc kết quả ----------

function asObject(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

export interface ModelInfo {
  id: string
  /** Nhóm do bên cung cấp ghi (ví dụ KingOfAPI ghi "code"), nếu có. */
  category?: string
}

/** Model OpenAI chính thức không dùng để chat thì bỏ khỏi danh sách. */
const OPENAI_SKIP = /(embedding|whisper|tts|dall-e|image|audio|realtime|transcribe|moderation|search|babbage|davinci)/

export const MODELS_MAX = 300

export function parseModels(conn: Connection, data: unknown): ModelInfo[] {
  const root = asObject(data)
  if (!root) return []
  const out: ModelInfo[] = []
  if (conn.compat === 'gemini') {
    for (const item of asArray(root['models'])) {
      const m = asObject(item)
      if (!m || typeof m['name'] !== 'string') continue
      if (!asArray(m['supportedGenerationMethods']).includes('generateContent')) continue
      const id = m['name'].replace(/^models\//, '')
      if (!id.startsWith('gemini') || /(embedding|tts|audio|live)/.test(id)) continue
      out.push(/image/.test(id) ? { id, category: 'image' } : { id })
    }
  } else {
    for (const item of asArray(root['data'])) {
      const m = asObject(item)
      if (!m || typeof m['id'] !== 'string') continue
      const id = m['id']
      if (conn.id === 'openai' && (!/^(gpt-|o\d|chatgpt-)/.test(id) || OPENAI_SKIP.test(id))) continue
      if (conn.id === 'xai' && (!/^grok/.test(id) || /(image|imagine|video|embed)/.test(id))) continue
      if (conn.id === 'meta' && /(image|video|voice|realtime|audio|embed|glimmer)/i.test(id)) continue
      const category = typeof m['category'] === 'string' && /^[a-z0-9 _-]{1,20}$/i.test(m['category']) ? m['category'] : undefined
      out.push(category ? { id, category } : { id })
    }
  }
  const seen = new Set<string>()
  return out
    .filter((m) => isModelName(m.id) && !seen.has(m.id) && (seen.add(m.id), true))
    .sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }))
    .slice(0, MODELS_MAX)
}

export type AskParse = { ok: true; text: string; truncated: boolean } | { ok: false; error: string }

export function parseAnswer(conn: Connection, data: unknown): AskParse {
  const root = asObject(data)
  if (!root) return { ok: false, error: `${conn.name} trả về dữ liệu không đọc được.` }
  switch (conn.compat) {
    case 'openai': {
      const choice = asObject(asArray(root['choices'])[0])
      const message = asObject(choice?.['message'])
      if (typeof message?.['refusal'] === 'string' && message['refusal']) {
        return { ok: false, error: `Model từ chối trả lời: ${message['refusal'].slice(0, 300)}` }
      }
      const text = typeof message?.['content'] === 'string' ? message['content'] : ''
      if (!text) return { ok: false, error: `${conn.name} không trả về chữ nào.` }
      return { ok: true, text, truncated: choice?.['finish_reason'] === 'length' }
    }
    case 'anthropic': {
      if (root['stop_reason'] === 'refusal') return { ok: false, error: 'Model từ chối trả lời câu này.' }
      const text = asArray(root['content'])
        .map((b) => asObject(b))
        .filter((b) => b?.['type'] === 'text' && typeof b['text'] === 'string')
        .map((b) => b!['text'] as string)
        .join('')
      if (!text) return { ok: false, error: `${conn.name} không trả về chữ nào.` }
      return { ok: true, text, truncated: root['stop_reason'] === 'max_tokens' }
    }
    case 'gemini': {
      const blocked = asObject(root['promptFeedback'])?.['blockReason']
      if (typeof blocked === 'string') return { ok: false, error: `Gemini chặn câu hỏi (${blocked}).` }
      const cand = asObject(asArray(root['candidates'])[0])
      const text = asArray(asObject(cand?.['content'])?.['parts'])
        .map((p) => asObject(p))
        .filter((p) => typeof p?.['text'] === 'string' && p['thought'] !== true)
        .map((p) => p!['text'] as string)
        .join('')
      if (!text) {
        const reason = typeof cand?.['finishReason'] === 'string' ? ` (${cand['finishReason']})` : ''
        return { ok: false, error: `Gemini không trả về chữ nào${reason}.` }
      }
      return { ok: true, text, truncated: cand?.['finishReason'] === 'MAX_TOKENS' }
    }
  }
}

/** Đọc lời báo lỗi của bên cung cấp nếu có, để ghi kèm. */
function vendorMessage(data: unknown): string {
  const root = asObject(data)
  const err = root?.['error']
  const msg = asObject(err)?.['message'] ?? (typeof err === 'string' ? err : undefined) ?? root?.['message']
  return typeof msg === 'string' ? msg.slice(0, 300) : ''
}

/** Đổi mã lỗi HTTP thành câu dễ hiểu. */
export function describeHttpError(conn: Connection, status: number, data: unknown): string {
  const name = conn.name
  const detail = vendorMessage(data)
  let main: string
  if (status === 400 && conn.compat === 'gemini' && /api key/i.test(detail)) main = `Khóa ${name} không đúng.`
  else if (status === 401 || status === 403) main = `Khóa ${name} không đúng hoặc không có quyền dùng model này.`
  else if (status === 404) main = `Không tìm thấy địa chỉ hoặc model ở ${name}. Kiểm tra địa chỉ gốc, rồi bấm Thử kết nối.`
  else if (status === 402) main = `Tài khoản ${name} chưa nạp tiền hoặc không đủ số dư.`
  else if (status === 429 && conn.compat === 'gemini')
    main = `${name} báo hết hạn mức (quota) hoặc gửi quá nhanh. Khóa gói miễn phí hay gặp lỗi này với model tạo ảnh: anh bật thanh toán cho dự án của khóa ở Google AI Studio (aistudio.google.com), hoặc chờ hạn mức làm mới.`
  else if (status === 429) main = `${name} báo gửi quá nhiều hoặc hết lượt. Thử lại sau ít phút, hoặc xem số dư.`
  else if (status >= 500) main = `Máy chủ ${name} đang lỗi (${status}). Thử lại sau ít phút.`
  else main = `${name} báo lỗi ${status}.`
  return detail ? `${main} Bên đó ghi: ${detail}` : main
}

// ---------- Việc dùng AI và thiết lập ----------

/** Các việc dùng khóa API; mỗi việc chọn một kết nối và một model. */
export type AiTask = 'kich_ban' | 'tieu_thuyet' | 'chuan_hoa' | 'phan_tich' | 've_ma' | 'code'

export const AI_TASKS: readonly { id: AiTask; label: string; note: string }[] = [
  { id: 'kich_ban', label: 'Viết kịch bản', note: 'tab Viết kịch bản' },
  { id: 'tieu_thuyet', label: 'Viết tiểu thuyết', note: 'tab Viết tiểu thuyết; nên dùng model mạnh về văn (Claude Opus, Sonnet)' },
  { id: 'chuan_hoa', label: 'Chuẩn hoá prompt ảnh', note: 'tab Tạo ảnh' },
  { id: 'phan_tich', label: 'Phân tích ảnh, thiết kế', note: 'Phân tích ảnh và tab Thiết kế; cần model đọc được ảnh (GPT, Gemini)' },
  { id: 've_ma', label: 'Vẽ bằng mã (SVG)', note: 'tab Thiết kế, thẻ Vẽ bằng mã; model chữ nào cũng được, Claude vẽ SVG tốt' },
  { id: 'code', label: 'Trợ lý code', note: 'tab Trợ lý code' }
]

export function isAiTask(value: unknown): value is AiTask {
  return typeof value === 'string' && AI_TASKS.some((t) => t.id === value)
}

/** Model gợi ý cho từng việc khi anh chưa chọn (anh chốt: thử Claude Sonnet và GPT Sol rồi chọn). */
export const PREFERRED_MODELS: Record<AiTask, readonly string[]> = {
  kich_ban: ['claude-sonnet-5-5', 'claude-opus-5-5', 'gpt-6.1-sol'],
  tieu_thuyet: ['claude-opus-5-5', 'claude-sonnet-5-5', 'gpt-6.1-sol'],
  chuan_hoa: ['claude-sonnet-5-5', 'gpt-6.1-sol', 'claude-haiku-5-5'],
  phan_tich: ['gpt-6.1-sol', 'gemini-3-pro', 'gemini-3.1-pro', 'claude-sonnet-5-5'],
  ve_ma: ['claude-sonnet-5-5', 'claude-opus-5-5', 'gpt-6.1-sol'],
  code: ['claude-sonnet-5-5', 'gpt-6.1-sol', 'gpt-6.2-sol']
}

export interface TaskChoice {
  conn: string
  model: string
}

export interface AiSettings {
  relays: RelayConfig[]
  /** Danh sách model lấy được lần thử kết nối gần nhất, theo kết nối. */
  models: Record<string, ModelInfo[]>
  tasks: Record<AiTask, TaskChoice | null>
}

export function defaultAiSettings(): AiSettings {
  return { relays: [kingOfApiPreset()], models: {}, tasks: { kich_ban: null, tieu_thuyet: null, chuan_hoa: null, phan_tich: null, ve_ma: null, code: null } }
}

function parseRelay(value: unknown): RelayConfig | null {
  const r = asObject(value)
  if (!r || typeof r['id'] !== 'string' || !/^relay-[a-z0-9-]{1,40}$/.test(r['id'])) return null
  const name = cleanName(r['name'])
  const baseUrl = cleanBaseUrl(r['baseUrl'])
  if (!name || !baseUrl || !isRelayCompat(r['compat'])) return null
  return { id: r['id'], name, compat: r['compat'], baseUrl }
}

function parseModelList(value: unknown): ModelInfo[] {
  const out: ModelInfo[] = []
  for (const item of asArray(value).slice(0, MODELS_MAX)) {
    const m = asObject(item)
    if (!m || !isModelName(m['id'])) continue
    const category = typeof m['category'] === 'string' && /^[a-z0-9 _-]{1,20}$/i.test(m['category']) ? m['category'] : undefined
    out.push(category ? { id: m['id'], category } : { id: m['id'] })
  }
  return out
}

/** Đọc thiết lập từ file, bỏ qua mọi giá trị không hợp lệ. */
export function parseAiSettings(data: unknown): AiSettings {
  const out = defaultAiSettings()
  const root = asObject(data)
  if (!root) return out
  if (Array.isArray(root['relays'])) {
    const relays: RelayConfig[] = []
    for (const item of root['relays']) {
      const r = parseRelay(item)
      if (r && !relays.some((x) => x.id === r.id) && relays.length < MAX_RELAYS) relays.push(r)
    }
    out.relays = relays
  }
  const ids = allConnections(out.relays).map((c) => c.id)
  const models = asObject(root['models'])
  for (const id of ids) {
    const list = parseModelList(models?.[id])
    if (list.length) out.models[id] = list
  }
  const tasks = asObject(root['tasks'])
  for (const t of AI_TASKS) {
    const v = asObject(tasks?.[t.id])
    if (v && typeof v['conn'] === 'string' && ids.includes(v['conn']) && isModelName(v['model'])) {
      out.tasks[t.id] = { conn: v['conn'], model: v['model'] }
    }
  }
  return out
}

/** Gợi ý model cho một việc từ danh sách vừa tải; không có model ưa thích thì lấy model chữ đầu tiên. */
export function suggestModel(task: AiTask, models: readonly ModelInfo[]): string {
  const text = models.filter((m) => m.category !== 'image')
  for (const id of PREFERRED_MODELS[task]) if (text.some((m) => m.id === id)) return id
  const plain = text.filter((m) => !/(preview|exp|-mini|-nano|-lite|latest|\d{4}-?\d{2}-?\d{2})/.test(m.id))
  const pool = plain.length ? plain : text
  return pool.length ? [...pool].sort((a, b) => b.id.localeCompare(a.id, 'en', { numeric: true }))[0]!.id : ''
}

/** Một lựa chọn model kèm tên để hiện cho anh. */
export interface ModelPick extends TaskChoice {
  label: string
}

/**
 * Model dự phòng khi model chính treo hoặc báo lỗi (bản 1.2.5): ưu tiên model khác tên theo danh sách gợi ý của việc,
 * rồi model cùng họ đọc được ảnh (GPT, Gemini, Claude), cuối cùng là cùng model qua kết nối khác.
 */
export function pickFallbacks(
  task: AiTask,
  connections: readonly { id: string; name: string; hasKey: boolean; models: readonly ModelInfo[] }[],
  primary: TaskChoice | null,
  max = 2
): ModelPick[] {
  const usable = connections.filter((c) => c.hasKey && c.models.length > 0)
  const out: ModelPick[] = []
  const seen = new Set<string>(primary ? [`${primary.conn}|${primary.model}`] : [])
  const add = (conn: { id: string; name: string }, model: string): void => {
    const key = `${conn.id}|${model}`
    if (seen.has(key) || out.length >= max) return
    seen.add(key)
    out.push({ conn: conn.id, model, label: `${model} (${conn.name})` })
  }
  const family = /^(gpt-[0-9]|gemini-[0-9.]+-(pro|flash)|claude-(sonnet|opus))/
  const skip = /(image|imagine|video|audio|tts|realtime|embed|mini|nano|lite)/
  const ids: string[] = [...PREFERRED_MODELS[task]]
  for (const c of usable) for (const m of c.models) if (family.test(m.id) && !skip.test(m.id) && m.category !== 'image' && !ids.includes(m.id)) ids.push(m.id)
  // Lượt 1: model khác tên với model chính. Lượt 2: cùng model, kết nối khác.
  for (const id of ids) {
    if (primary && id === primary.model) continue
    const conn = usable.find((c) => c.models.some((m) => m.id === id))
    if (conn) add(conn, id)
  }
  if (primary) for (const c of usable) if (c.id !== primary.conn && c.models.some((m) => m.id === primary.model)) add(c, primary.model)
  return out
}

export interface ConnectionStatus extends Connection {
  hasKey: boolean
  /** 4 ký tự cuối của khóa. */
  tail: string
  models: ModelInfo[]
}

/** Trạng thái gửi sang giao diện. Không bao giờ có khóa đầy đủ. */
export interface AiStatus {
  canEncrypt: boolean
  connections: ConnectionStatus[]
  tasks: Record<AiTask, TaskChoice | null>
}

export type AiResult<T> = ({ ok: true } & T) | { ok: false; error: string }
export type AiAck = AiResult<object>
export type TestResult = AiResult<{ models: ModelInfo[] }>
export type AskResult = AiResult<{ text: string; truncated: boolean; ms: number; model: string; conn: string }>

/** Tin tiến trình chính gửi sang giao diện trong lúc câu trả lời hiện dần. */
export type StreamEvent =
  | { id: string; type: 'delta'; text: string }
  | { id: string; type: 'done'; text: string; truncated: boolean; ms: number; model: string; conn: string; stopped: boolean }
  | { id: string; type: 'error'; error: string }

export interface StreamTarget {
  /** Việc dùng để lấy kết nối và model mặc định. */
  task: AiTask
  /** Chọn model khác cho lần này (để so sánh), không đổi mặc định. */
  conn?: string
  model?: string
}

/** Trần token theo việc. Bên trung gian giữ tiền ví theo trần này, nên không đặt quá cao. */
export const TASK_MAX_TOKENS: Record<AiTask, number> = { kich_ban: 8000, tieu_thuyet: 16000, chuan_hoa: 3000, phan_tich: 6000, ve_ma: 16000, code: 16000 }
export type AddRelayResult = AiResult<{ id: string }>

export interface RelayInput {
  name: string
  compat: RelayCompat
  baseUrl: string
}

/** Trần token cho ô Hỏi nhanh ở giai đoạn 1: đủ để thử, không giữ nhiều tiền ví. */
export const QUICK_MAX_TOKENS = 1024
