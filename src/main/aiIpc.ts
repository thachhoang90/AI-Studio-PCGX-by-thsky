import { app, ipcMain, net, safeStorage, type IpcMainInvokeEvent, type WebContents } from 'electron'
import { join } from 'node:path'
import {
  MAX_RELAYS,
  PROMPT_MAX,
  QUICK_MAX_TOKENS,
  TASK_MAX_TOKENS,
  cleanAskRequest,
  cleanBaseUrl,
  cleanKey,
  cleanName,
  isAiTask,
  isModelName,
  isRelayCompat,
  makeRelayId,
  type AddRelayResult,
  type AiAck,
  type AiStatus,
  type AskResult,
  type StreamEvent,
  type TestResult
} from '../shared/ai'
import { AiClient, type Fetcher } from './aiClient'
import { AiStore, type Cipher } from './aiStore'

// Nối khóa API với giao diện. Giao diện chỉ gửi khóa vào để lưu, không có lệnh nào đọc khóa ra.

const cipher: Cipher = {
  available: () => safeStorage.isAsyncEncryptionAvailable(),
  encrypt: (text) => safeStorage.encryptStringAsync(text),
  decrypt: async (data) => {
    const r = await safeStorage.decryptStringAsync(data)
    return { text: r.result, reEncrypt: r.shouldReEncrypt }
  }
}

const fetcher: Fetcher = async (url, init) => {
  const res = await net.fetch(url, { method: init.method, headers: init.headers, body: init.body, signal: init.signal })
  return {
    status: res.status,
    ok: res.ok,
    contentType: res.headers.get('content-type') ?? '',
    text: () => res.text(),
    chunks: async function* () {
      if (!res.body) return
      const reader = res.body.getReader()
      try {
        for (;;) {
          const { done, value } = await reader.read()
          if (done) return
          if (value) yield value
        }
      } finally {
        reader.releaseLock()
      }
    }
  }
}

let store: AiStore | null = null
let client: AiClient | null = null

async function ready(): Promise<{ store: AiStore; client: AiClient }> {
  if (!store) {
    store = new AiStore(join(app.getPath('userData'), 'khoa-api.json'), cipher)
    client = new AiClient(store, fetcher)
  }
  await store.load()
  return { store, client: client as AiClient }
}

function isConnId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-z0-9-]{1,60}$/.test(value)
}

export function registerAiIpc(isTrusted: (event: IpcMainInvokeEvent) => boolean): void {
  const denied = { ok: false as const, error: 'Không được phép' }
  const handle = <R>(channel: string, deniedValue: R, fn: (...args: unknown[]) => Promise<R>): void => {
    ipcMain.handle(channel, async (event, ...args) => {
      if (!isTrusted(event)) return deniedValue
      try {
        return await fn(...args)
      } catch (err) {
        console.error(`[${channel}]`, err instanceof Error ? err.message : 'lỗi')
        const msg = err instanceof Error ? err.message : 'Có lỗi khi lưu thiết lập'
        return (typeof deniedValue === 'object' && deniedValue !== null && 'ok' in deniedValue
          ? { ok: false, error: msg }
          : deniedValue) as R
      }
    })
  }

  handle<AiStatus | null>('ai:status', null, async () => (await ready()).store.status())

  handle<AiAck>('ai:setKey', denied, async (conn, raw) => {
    if (!isConnId(conn)) return denied
    const key = cleanKey(raw)
    if (!key) return { ok: false, error: 'Khóa không hợp lệ: khóa phải liền một dải, không có dấu cách.' }
    await (await ready()).store.setKey(conn, key)
    return { ok: true }
  })

  handle<AiAck>('ai:clearKey', denied, async (conn) => {
    if (!isConnId(conn)) return denied
    await (await ready()).store.clearKey(conn)
    return { ok: true }
  })

  handle<TestResult>('ai:test', denied, async (conn) => {
    if (!isConnId(conn)) return denied
    return (await ready()).client.test(conn)
  })

  handle<AddRelayResult>('ai:addRelay', denied, async (input) => {
    const r = input !== null && typeof input === 'object' ? (input as Record<string, unknown>) : {}
    const name = cleanName(r['name'])
    const baseUrl = cleanBaseUrl(r['baseUrl'])
    if (!name) return { ok: false, error: 'Tên không hợp lệ (tối đa 40 ký tự).' }
    if (!baseUrl) return { ok: false, error: 'Địa chỉ gốc phải bắt đầu bằng https:// và không có dấu ? hay #.' }
    if (!isRelayCompat(r['compat'])) return { ok: false, error: 'Kiểu API không hợp lệ.' }
    const compat = r['compat']
    const { store: s } = await ready()
    const relays = s.getSettings().relays
    if (relays.length >= MAX_RELAYS) return { ok: false, error: `Tối đa ${MAX_RELAYS} bên trung gian.` }
    const id = makeRelayId(name, relays.map((x) => x.id))
    await s.update((st) => {
      st.relays.push({ id, name, compat, baseUrl })
    })
    return { ok: true, id }
  })

  handle<AiAck>('ai:updateRelay', denied, async (id, input) => {
    if (!isConnId(id)) return denied
    const r = input !== null && typeof input === 'object' ? (input as Record<string, unknown>) : {}
    const baseUrl = cleanBaseUrl(r['baseUrl'])
    if (!baseUrl) return { ok: false, error: 'Địa chỉ gốc phải bắt đầu bằng https:// và không có dấu ? hay #.' }
    if (!isRelayCompat(r['compat'])) return { ok: false, error: 'Kiểu API không hợp lệ.' }
    const compat = r['compat']
    const { store: s } = await ready()
    if (!s.getSettings().relays.some((x) => x.id === id)) return { ok: false, error: 'Không có bên trung gian này.' }
    await s.update((st) => {
      const relay = st.relays.find((x) => x.id === id)
      if (!relay) return
      // Đổi địa chỉ hay kiểu API thì danh sách model cũ không còn chắc đúng.
      if (relay.baseUrl !== baseUrl || relay.compat !== compat) delete st.models[id]
      relay.baseUrl = baseUrl
      relay.compat = compat
    })
    return { ok: true }
  })

  handle<AiAck>('ai:removeRelay', denied, async (id) => {
    if (!isConnId(id) || !id.startsWith('relay-')) return denied
    await (await ready()).store.update((st) => {
      st.relays = st.relays.filter((x) => x.id !== id)
      delete st.models[id]
    })
    return { ok: true }
  })

  handle<AiAck>('ai:setTask', denied, async (task, conn, model) => {
    if (!isAiTask(task)) return denied
    const { store: s } = await ready()
    if (conn === '' || conn === null) {
      await s.update((st) => {
        st.tasks[task] = null
      })
      return { ok: true }
    }
    if (!isConnId(conn) || !s.connection(conn) || !isModelName(model)) return { ok: false, error: 'Chọn kết nối và model hợp lệ.' }
    await s.update((st) => {
      st.tasks[task] = { conn, model }
    })
    return { ok: true }
  })

  // Hỏi nhanh để thử model ở chế độ API (giai đoạn 1). Giai đoạn sau thay bằng màn hình đầy đủ.
  handle<AskResult>('ai:quickAsk', denied, async (task, prompt) => {
    if (!isAiTask(task)) return denied
    if (typeof prompt !== 'string' || prompt.length > PROMPT_MAX) return { ok: false, error: 'Câu hỏi không hợp lệ.' }
    return (await ready()).client.askForTask(task, { prompt, maxTokens: QUICK_MAX_TOKENS })
  })

  // Câu trả lời hiện dần (giai đoạn 2). Giao diện đặt mã cho lượt gửi; tiến trình chính gửi từng mẩu
  // qua kênh ai:stream. Mỗi lúc chỉ chạy tối đa 4 lượt, bấm Dừng thì hủy lượt đó.
  const running = new Map<string, { controller: AbortController; sender: WebContents }>()

  ipcMain.handle('ai:streamStart', async (event, id: unknown, target: unknown, request: unknown) => {
    if (!isTrusted(event)) return denied
    if (typeof id !== 'string' || !/^[a-z0-9-]{6,40}$/.test(id) || running.has(id)) return { ok: false, error: 'Mã lượt gửi không hợp lệ.' }
    if (running.size >= 4) return { ok: false, error: 'Đang có quá nhiều lượt gửi. Chờ một lượt xong rồi thử lại.' }
    const t = target !== null && typeof target === 'object' ? (target as Record<string, unknown>) : {}
    const task = t['task']
    if (!isAiTask(task)) return { ok: false, error: 'Việc không hợp lệ.' }
    const connId = t['conn']
    const model = t['model']
    if (connId !== undefined && !isConnId(connId)) return { ok: false, error: 'Kết nối không hợp lệ.' }
    if (model !== undefined && !isModelName(model)) return { ok: false, error: 'Tên model không hợp lệ.' }
    const req = cleanAskRequest(request)
    if (typeof req === 'string') return { ok: false, error: req }
    req.maxTokens = Math.min(req.maxTokens ?? TASK_MAX_TOKENS[task], TASK_MAX_TOKENS[task])
    const { client: c } = await ready()
    const resolved = c.resolve(task, connId as string | undefined, model as string | undefined)
    if (typeof resolved === 'string') return { ok: false, error: resolved }
    const controller = new AbortController()
    const sender = event.sender
    running.set(id, { controller, sender })
    const emit = (e: StreamEvent): void => {
      if (!sender.isDestroyed()) sender.send('ai:stream', e)
    }
    void c.stream(id, resolved, req, controller.signal, emit).finally(() => running.delete(id))
    return { ok: true, model: resolved.model, conn: resolved.conn.id }
  })

  ipcMain.handle('ai:streamStop', (event, id: unknown) => {
    if (!isTrusted(event) || typeof id !== 'string') return false
    const r = running.get(id)
    if (!r || r.sender !== event.sender) return false
    r.controller.abort()
    return true
  })
}
