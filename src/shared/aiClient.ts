import {
  AI_TASKS,
  SseParser,
  buildAsk,
  buildListModels,
  describeHttpError,
  isModelName,
  messagesOf,
  parseAnswer,
  parseModels,
  parseStreamData,
  suggestModel,
  type AiTask,
  type AskRequest,
  type AskResult,
  type Connection,
  type HttpRequest,
  type StreamEvent,
  type TestResult
} from './ai'
import { estimateTokens, parseModelPrice, parseUsage, type LedgerEntry } from './cost'
import {
  IMAGE_COUNT_MAX,
  buildGeminiImageRequest,
  isAspectRejection,
  parseGeminiImage,
  type ImageAspect
} from './imageGen'
import type { AiSettings, AskImage } from './ai'

/** Nơi giữ khóa và thiết lập: app Windows dùng file mã hóa bằng Windows, bản web dùng kho có mật khẩu. */
export interface KeySource {
  connection: (id: string) => Connection | null
  getKey: (id: string) => string | null
  getSettings: () => AiSettings
  update: (change: (s: AiSettings) => void) => Promise<void>
  /** Bản web: khóa đang bị khóa bằng mật khẩu thì trả lời nhắc mở khóa. */
  lockedMessage?: () => string | null
}

/** Đổi base64 thành byte, chạy được cả trong Node và trình duyệt. */
export function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

export interface ClientHooks {
  /** Ghi sổ chi phí sau mỗi lần gọi API. */
  onUsage?: (e: Omit<LedgerEntry, 'at'>) => void
  /** Giá đọc được trong danh sách model của bên cung cấp. */
  onPrices?: (conn: string, prices: { model: string; input: number; output: number }[]) => void
}

export type GeneratedImage = { ok: true; bytes: Uint8Array; mediaType: string; note: string } | { ok: false; error: string }

const TIMEOUT_IMAGE_MS = 240_000

function requestChars(req: AskRequest): number {
  return (req.system?.length ?? 0) + messagesOf(req).reduce((n, m) => n + m.text.length + (m.images?.length ?? 0) * 3000, 0)
}

// Gửi yêu cầu tới API bằng khóa đã lưu. Hàm gửi HTTP được truyền vào: bài thử dùng hàm giả,
// app Windows dùng net.fetch của Electron (đi theo cài đặt proxy của Windows), bản web dùng fetch của trình duyệt.

export interface FetchResponse {
  status: number
  ok: boolean
  /** Kiểu nội dung trả về, để biết bên kia có gửi hiện dần hay không. */
  contentType?: string
  text: () => Promise<string>
  /** Đọc dần từng mẩu; chỉ cần cho câu trả lời hiện dần. */
  chunks?: () => AsyncIterable<Uint8Array>
}

export type Fetcher = (
  url: string,
  init: { method: string; headers: Record<string, string>; body?: string; signal: AbortSignal }
) => Promise<FetchResponse>

const TIMEOUT_LIST_MS = 20_000
const TIMEOUT_ASK_MS = 180_000
/** Hiện dần: hủy nếu bên kia im lặng quá lâu giữa hai mẩu. */
const STREAM_IDLE_MS = 120_000
/** Lời đáp quá 5 MB thì bỏ, tránh treo giao diện. */
const RESPONSE_MAX = 5_000_000

type Sent = { ok: true; data: unknown } | { ok: false; error: string }

type Target = { conn: Connection; key: string; model: string }

function parseJson(raw: string): unknown {
  try {
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export class AiClient {
  constructor(
    private readonly store: KeySource,
    private readonly fetcher: Fetcher,
    private readonly now: () => number = Date.now,
    private readonly hooks: ClientHooks = {}
  ) {}

  private record(conn: string, model: string, task: string, usage: { input?: number; output?: number }, req: AskRequest | null, outChars: number, images = 0): void {
    const estimated = usage.input === undefined || usage.output === undefined
    this.hooks.onUsage?.({
      conn,
      model,
      task,
      input: usage.input ?? (req ? estimateTokens(requestChars(req)) : 0),
      output: usage.output ?? estimateTokens(outChars),
      images,
      estimated
    })
  }

  private async send(conn: Connection, req: HttpRequest, timeoutMs: number): Promise<Sent> {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
      const res = await this.fetcher(req.url, { method: req.method, headers: req.headers, body: req.body, signal: controller.signal })
      const raw = await res.text()
      if (raw.length > RESPONSE_MAX) return { ok: false, error: `${conn.name} trả về dữ liệu quá lớn.` }
      const data = parseJson(raw)
      if (!res.ok) return { ok: false, error: describeHttpError(conn, res.status, data) }
      if (data === null) return { ok: false, error: `${conn.name} trả về dữ liệu không phải JSON. Kiểm tra địa chỉ gốc.` }
      return { ok: true, data }
    } catch (err) {
      if (controller.signal.aborted) return { ok: false, error: `${conn.name} không trả lời sau ${Math.round(timeoutMs / 1000)} giây.` }
      const msg = err instanceof Error ? err.message : String(err)
      return { ok: false, error: `Không kết nối được tới ${conn.name}. Kiểm tra mạng và địa chỉ gốc. (${msg.slice(0, 200)})` }
    } finally {
      clearTimeout(timer)
    }
  }

  /**
   * Thử khóa bằng cách lấy danh sách model (không tốn tiền). Lưu danh sách, và việc nào
   * chưa chọn model thì gợi ý một model của kết nối này.
   */
  async test(connId: string): Promise<TestResult> {
    const conn = this.store.connection(connId)
    if (!conn) return { ok: false, error: 'Không có kết nối này.' }
    const key = this.store.getKey(connId)
    if (!key) return { ok: false, error: this.store.lockedMessage?.() ?? `Chưa có khóa ${conn.name}.` }
    const sent = await this.send(conn, buildListModels(conn, key), TIMEOUT_LIST_MS)
    if (!sent.ok) return sent
    const models = parseModels(conn, sent.data)
    if (models.length === 0) return { ok: false, error: `Khóa dùng được nhưng ${conn.name} không trả về model nào.` }
    const raw = (sent.data as { data?: unknown }).data
    if (Array.isArray(raw)) {
      const prices = raw
        .map((m) => ({ id: (m as { id?: unknown })?.id, price: parseModelPrice(m) }))
        .filter((x): x is { id: string; price: { input: number; output: number } } => typeof x.id === 'string' && x.price !== null)
        .map((x) => ({ model: x.id, ...x.price }))
      if (prices.length) this.hooks.onPrices?.(connId, prices)
    }
    await this.store.update((s) => {
      s.models[connId] = models
      for (const t of AI_TASKS) {
        if (s.tasks[t.id]) continue
        const model = suggestModel(t.id, models)
        if (model) s.tasks[t.id] = { conn: connId, model }
      }
    })
    return { ok: true, models }
  }

  /** Kết nối, khóa và model sẽ dùng: model chọn riêng cho lần này, nếu không thì model của việc. */
  resolve(task: AiTask, connId?: string, model?: string): Target | string {
    const choice = connId && model ? { conn: connId, model } : this.store.getSettings().tasks[task]
    if (!choice) return 'Việc này chưa chọn model. Vào Cài đặt khóa API để chọn.'
    const conn = this.store.connection(choice.conn)
    if (!conn) return 'Không có kết nối này.'
    const key = this.store.getKey(choice.conn)
    if (!key) return this.store.lockedMessage?.() ?? `Chưa có khóa ${conn.name}. Vào Cài đặt khóa API để nhập.`
    if (!isModelName(choice.model)) return 'Tên model không hợp lệ.'
    return { conn, key, model: choice.model }
  }

  async ask(connId: string, model: string, req: AskRequest): Promise<AskResult> {
    const t = this.resolve('kich_ban', connId, model)
    if (typeof t === 'string') return { ok: false, error: t }
    return this.askTarget(t, req, 'thu_nhanh')
  }

  /** Hỏi theo việc, dùng kết nối và model đã chọn cho việc đó trong Cài đặt. */
  async askForTask(task: AiTask, req: AskRequest): Promise<AskResult> {
    const t = this.resolve(task)
    if (typeof t === 'string') return { ok: false, error: t }
    return this.askTarget(t, req, task)
  }

  private async askTarget({ conn, key, model }: Target, req: AskRequest, task: string): Promise<AskResult> {
    if (!messagesOf(req).some((m) => m.text.trim())) return { ok: false, error: 'Câu hỏi đang trống.' }
    const started = this.now()
    const sent = await this.send(conn, buildAsk(conn, key, model, req), TIMEOUT_ASK_MS)
    if (!sent.ok) return sent
    const parsed = parseAnswer(conn, sent.data)
    if (!parsed.ok) return parsed
    this.record(conn.id, model, task, parseUsage(conn.compat, sent.data), req, parsed.text.length)
    return { ok: true, text: parsed.text, truncated: parsed.truncated, ms: this.now() - started, model, conn: conn.id }
  }

  /**
   * Hỏi và nhận câu trả lời hiện dần. emit nhận từng mẩu chữ, rồi một tin done hoặc error.
   * Bên kia không gửi hiện dần (trả JSON một lần) thì đọc cả câu trả lời và gửi một mẩu.
   */
  async stream(id: string, target: Target, req: AskRequest, signal: AbortSignal, emit: (e: StreamEvent) => void, task = 'kich_ban'): Promise<void> {
    const { conn, key, model } = target
    const started = this.now()
    const controller = new AbortController()
    const onAbort = (): void => controller.abort()
    signal.addEventListener('abort', onAbort)
    let idle: ReturnType<typeof setTimeout> | undefined
    let timedOut = false
    const kick = (): void => {
      clearTimeout(idle)
      idle = setTimeout(() => {
        timedOut = true
        controller.abort()
      }, STREAM_IDLE_MS)
    }
    let text = ''
    let truncated = false
    const usage: { input?: number; output?: number } = {}
    const done = (stopped: boolean): void => {
      this.record(conn.id, model, task, usage, req, text.length)
      emit({ id, type: 'done', text, truncated, ms: this.now() - started, model, conn: conn.id, stopped })
    }
    try {
      kick()
      const http = buildAsk(conn, key, model, req, true)
      const res = await this.fetcher(http.url, { method: http.method, headers: http.headers, body: http.body, signal: controller.signal })
      if (!res.ok) {
        emit({ id, type: 'error', error: describeHttpError(conn, res.status, parseJson(await res.text())) })
        return
      }
      if (!res.chunks || !/event-stream/i.test(res.contentType ?? '')) {
        const raw = await res.text()
        Object.assign(usage, parseUsage(conn.compat, parseJson(raw)))
        const parsed = parseAnswer(conn, parseJson(raw))
        if (!parsed.ok) {
          emit({ id, type: 'error', error: parsed.error })
          return
        }
        text = parsed.text
        truncated = parsed.truncated
        emit({ id, type: 'delta', text })
        done(false)
        return
      }
      const parser = new SseParser()
      const decoder = new TextDecoder()
      const handle = (datas: string[]): string | null => {
        for (const d of datas) {
          if (d.includes('sage')) {
            const u = parseUsage(conn.compat, parseJson(d))
            if (u.input !== undefined) usage.input = Math.max(usage.input ?? 0, u.input)
            if (u.output !== undefined) usage.output = Math.max(usage.output ?? 0, u.output)
          }
          const piece = parseStreamData(conn, d)
          if (piece.error) return piece.error
          if (piece.truncated) truncated = true
          if (piece.text) {
            text += piece.text
            if (text.length > RESPONSE_MAX) return `${conn.name} trả về quá dài.`
            emit({ id, type: 'delta', text: piece.text })
          }
        }
        return null
      }
      for await (const chunk of res.chunks()) {
        kick()
        const err = handle(parser.push(decoder.decode(chunk, { stream: true })))
        if (err) {
          controller.abort()
          emit({ id, type: 'error', error: err })
          return
        }
      }
      const err = handle(parser.flush())
      if (err) {
        emit({ id, type: 'error', error: err })
        return
      }
      if (!text) {
        emit({ id, type: 'error', error: `${conn.name} không trả về chữ nào.` })
        return
      }
      done(false)
    } catch (err) {
      if (signal.aborted) {
        done(true)
        return
      }
      if (timedOut) {
        emit({ id, type: 'error', error: `${conn.name} ngừng gửi quá ${STREAM_IDLE_MS / 1000} giây.` })
        return
      }
      const msg = err instanceof Error ? err.message : String(err)
      emit({ id, type: 'error', error: `Không kết nối được tới ${conn.name}. Kiểm tra mạng. (${msg.slice(0, 200)})` })
    } finally {
      clearTimeout(idle)
      signal.removeEventListener('abort', onAbort)
    }
  }

  /**
   * Tạo ảnh bằng Gemini (cần khóa Google chính thức). Mỗi ảnh là một lượt gọi, chạy song song.
   * Model không nhận ô khổ ảnh thì gửi lại không kèm ô đó.
   */
  async generateImages(model: string, prompt: string, aspect: ImageAspect, count: number, refs: readonly AskImage[]): Promise<GeneratedImage[]> {
    const conn = this.store.connection('google')
    const key = this.store.getKey('google')
    if (!conn || !key) return [{ ok: false, error: this.store.lockedMessage?.() ?? 'Tạo ảnh cần khóa Google (Gemini) chính thức. Vào Cài đặt khóa API để nhập.' }]
    const n = Math.max(1, Math.min(IMAGE_COUNT_MAX, Math.round(count)))
    const one = async (): Promise<GeneratedImage> => {
      let sent = await this.send(conn, buildGeminiImageRequest(conn.baseUrl, key, model, prompt, aspect, refs), TIMEOUT_IMAGE_MS)
      if (!sent.ok && isAspectRejection(sent.error)) {
        sent = await this.send(conn, buildGeminiImageRequest(conn.baseUrl, key, model, prompt, aspect, refs, false), TIMEOUT_IMAGE_MS)
      }
      if (!sent.ok) return sent
      const parsed = parseGeminiImage(sent.data)
      const u = parseUsage('gemini', sent.data)
      this.record(conn.id, model, 'tao_anh', u, { prompt: prompt + ' '.repeat(refs.length * 3000) }, 0, parsed.ok ? 1 : 0)
      if (!parsed.ok) return parsed
      return { ok: true, bytes: base64ToBytes(parsed.b64), mediaType: parsed.mediaType, note: parsed.note }
    }
    return Promise.all(Array.from({ length: n }, one))
  }
}
