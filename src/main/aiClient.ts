import {
  AI_TASKS,
  PROMPT_MAX,
  SYSTEM_MAX,
  buildAsk,
  buildListModels,
  describeHttpError,
  isModelName,
  parseAnswer,
  parseModels,
  suggestModel,
  type AiTask,
  type AskRequest,
  type AskResult,
  type Connection,
  type HttpRequest,
  type TestResult
} from '../shared/ai'
import type { AiStore } from './aiStore'

// Gửi yêu cầu tới API bằng khóa đã lưu. Hàm gửi HTTP được truyền vào, để bài thử dùng hàm giả,
// còn app dùng net.fetch của Electron (đi theo cài đặt proxy của Windows).

export type Fetcher = (
  url: string,
  init: { method: string; headers: Record<string, string>; body?: string; signal: AbortSignal }
) => Promise<{ status: number; ok: boolean; text: () => Promise<string> }>

const TIMEOUT_LIST_MS = 20_000
const TIMEOUT_ASK_MS = 180_000
/** Lời đáp quá 5 MB thì bỏ, tránh treo giao diện. */
const RESPONSE_MAX = 5_000_000

type Sent = { ok: true; data: unknown } | { ok: false; error: string }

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
      let data: unknown = null
      try {
        data = raw ? JSON.parse(raw) : null
      } catch {
        data = null
      }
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

  async ask(connId: string, model: string, req: AskRequest): Promise<AskResult> {
    const conn = this.store.connection(connId)
    if (!conn) return { ok: false, error: 'Không có kết nối này.' }
    const key = this.store.getKey(connId)
    if (!key) return { ok: false, error: `Chưa có khóa ${conn.name}. Vào Cài đặt khóa API để nhập.` }
    if (!isModelName(model)) return { ok: false, error: 'Chưa chọn model. Vào Cài đặt khóa API, bấm Thử kết nối rồi chọn model.' }
    const prompt = req.prompt.trim()
    if (!prompt) return { ok: false, error: 'Câu hỏi đang trống.' }
    if (prompt.length > PROMPT_MAX || (req.system?.length ?? 0) > SYSTEM_MAX) return { ok: false, error: 'Câu hỏi quá dài.' }
    const started = this.now()
    const sent = await this.send(conn, buildAsk(conn, key, model, { ...req, prompt }), TIMEOUT_ASK_MS)
    if (!sent.ok) return sent
    const parsed = parseAnswer(conn, sent.data)
    if (!parsed.ok) return parsed
    return { ok: true, text: parsed.text, truncated: parsed.truncated, ms: this.now() - started, model, conn: connId }
  }

  /** Hỏi theo việc, dùng kết nối và model đã chọn cho việc đó trong Cài đặt. */
  async askForTask(task: AiTask, req: AskRequest): Promise<AskResult> {
    const choice = this.store.getSettings().tasks[task]
    if (!choice) return { ok: false, error: 'Việc này chưa chọn model. Vào Cài đặt khóa API để chọn.' }
    return this.ask(choice.conn, choice.model, req)
  }
}
