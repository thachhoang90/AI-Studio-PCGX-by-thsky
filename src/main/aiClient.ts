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
} from '../shared/ai'
import type { AiStore } from './aiStore'

// Gửi yêu cầu tới API bằng khóa đã lưu. Hàm gửi HTTP được truyền vào, để bài thử dùng hàm giả,
// còn app dùng net.fetch của Electron (đi theo cài đặt proxy của Windows).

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
    private readonly store: AiStore,
    private readonly fetcher: Fetcher,
    private readonly now: () => number = Date.now
  ) {}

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
    if (!key) return { ok: false, error: `Chưa có khóa ${conn.name}.` }
    const sent = await this.send(conn, buildListModels(conn, key), TIMEOUT_LIST_MS)
    if (!sent.ok) return sent
    const models = parseModels(conn, sent.data)
    if (models.length === 0) return { ok: false, error: `Khóa dùng được nhưng ${conn.name} không trả về model nào.` }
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
    if (!key) return `Chưa có khóa ${conn.name}. Vào Cài đặt khóa API để nhập.`
    if (!isModelName(choice.model)) return 'Tên model không hợp lệ.'
    return { conn, key, model: choice.model }
  }

  async ask(connId: string, model: string, req: AskRequest): Promise<AskResult> {
    const t = this.resolve('kich_ban', connId, model)
    if (typeof t === 'string') return { ok: false, error: t }
    return this.askTarget(t, req)
  }

  /** Hỏi theo việc, dùng kết nối và model đã chọn cho việc đó trong Cài đặt. */
  async askForTask(task: AiTask, req: AskRequest): Promise<AskResult> {
    const t = this.resolve(task)
    if (typeof t === 'string') return { ok: false, error: t }
    return this.askTarget(t, req)
  }

  private async askTarget({ conn, key, model }: Target, req: AskRequest): Promise<AskResult> {
    if (!messagesOf(req).some((m) => m.text.trim())) return { ok: false, error: 'Câu hỏi đang trống.' }
    const started = this.now()
    const sent = await this.send(conn, buildAsk(conn, key, model, req), TIMEOUT_ASK_MS)
    if (!sent.ok) return sent
    const parsed = parseAnswer(conn, sent.data)
    if (!parsed.ok) return parsed
    return { ok: true, text: parsed.text, truncated: parsed.truncated, ms: this.now() - started, model, conn: conn.id }
  }

  /**
   * Hỏi và nhận câu trả lời hiện dần. emit nhận từng mẩu chữ, rồi một tin done hoặc error.
   * Bên kia không gửi hiện dần (trả JSON một lần) thì đọc cả câu trả lời và gửi một mẩu.
   */
  async stream(id: string, target: Target, req: AskRequest, signal: AbortSignal, emit: (e: StreamEvent) => void): Promise<void> {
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
    const done = (stopped: boolean): void =>
      emit({ id, type: 'done', text, truncated, ms: this.now() - started, model, conn: conn.id, stopped })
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
}
