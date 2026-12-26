import pkg from '../../../../package.json'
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
  type AiAck,
  type StreamEvent
} from '../../../shared/ai'
import { AiClient, type Fetcher } from '../../../shared/aiClient'
import { APP_NAME } from '../../../shared/appInfo'
import { cleanDrawSave } from '../../../shared/codeDraw'
import { cleanPrice } from '../../../shared/cost'
import { isGeminiImageModel, isImageAspect } from '../../../shared/imageGen'
import type { LibraryItem } from '../../../shared/library'
import type { CleanGroup, CleanGroupId, StorageReport } from '../../../shared/storage'
import { idbDel, idbGet, idbKeys, idbSet } from './idb'
import type { AppApi } from '../../../preload/api'
import { PASSPHRASE_MIN } from './vault'
import { WebAiStore } from './webAiStore'
import { webCodeApi } from './webCode'
import { webFontsApi } from './webFonts'
import { webNovelsApi } from './webNovels'
import { webLicenseApi } from './webLicense'
import { WebLedger, WebLibrary } from './webStores'

// Bản web: dựng cùng bộ lệnh window.api như app Windows, nhưng chạy ngay trong trình duyệt.
// Khóa API mã hóa bằng mật khẩu, gọi API thẳng từ trình duyệt, dữ liệu lưu trong IndexedDB.

const CORS_KEY = 'ai-studio-pcgx:chuyen-tiep'
/** Các API chính thức cho phép gọi thẳng từ trình duyệt; bên khác đi qua địa chỉ chuyển tiếp nếu anh đặt. */
const DIRECT_HOSTS = new Set(['api.openai.com', 'api.anthropic.com', 'generativelanguage.googleapis.com'])

export function getCorsProxy(): string {
  try {
    return localStorage.getItem(CORS_KEY) ?? ''
  } catch {
    return ''
  }
}

function setCorsProxy(url: string): AiAck {
  const t = url.trim()
  if (!t) {
    localStorage.removeItem(CORS_KEY)
    return { ok: true }
  }
  const clean = cleanBaseUrl(t)
  if (!clean) return { ok: false, error: 'Địa chỉ chuyển tiếp phải bắt đầu bằng https:// và không có dấu ? hay #.' }
  localStorage.setItem(CORS_KEY, clean)
  return { ok: true }
}

/** Đường đi thật của yêu cầu: thẳng tới API chính thức, hoặc qua địa chỉ chuyển tiếp với bên khác. */
export function routeUrl(url: string, proxy: string): string {
  if (!proxy) return url
  try {
    if (DIRECT_HOSTS.has(new URL(url).hostname)) return url
  } catch {
    return url
  }
  return `${proxy.replace(/\/+$/, '')}/${url}`
}

const fetcher: Fetcher = async (url, init) => {
  const headers = { ...init.headers }
  // Anthropic chỉ nhận lời gọi từ trình duyệt khi có dòng này.
  if (headers['anthropic-version']) headers['anthropic-dangerous-direct-browser-access'] = 'true'
  let res: Response
  try {
    res = await fetch(routeUrl(url, getCorsProxy()), {
      method: init.method,
      headers,
      body: init.body,
      signal: init.signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer'
    })
  } catch (err) {
    if (init.signal.aborted) throw err
    throw new Error(
      'Trình duyệt không gửi được: mất mạng, hoặc bên kia không cho gọi từ trang web (CORS). Với bên trung gian, đặt địa chỉ chuyển tiếp ở Cài đặt.'
    )
  }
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

function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export function createWebApi(): AppApi {
  const store = new WebAiStore()
  const ledger = new WebLedger()
  const library = new WebLibrary()
  const client = new AiClient(store, fetcher, Date.now, {
    onUsage: (e) => ledger.record(e),
    onPrices: (conn, prices) => void ledger.setAutoPrices(conn, prices)
  })
  const ready = (): Promise<unknown> => Promise.all([store.load(), ledger.load(), library.load()])
  const fail = (err: unknown): { ok: false; error: string } => ({ ok: false, error: err instanceof Error ? err.message : 'Có lỗi' })
  const streamListeners = new Set<(e: StreamEvent) => void>()
  const running = new Map<string, AbortController>()
  const urls = new Map<string, string>()

  const imageUrl = async (id: string): Promise<string | null> => {
    await ready()
    const cached = urls.get(id)
    if (cached) return cached
    const blob = await library.imageBlob(id)
    if (!blob) return null
    const url = URL.createObjectURL(blob)
    urls.set(id, url)
    return url
  }

  return {
    web: {
      vaultState: async () => {
        await ready()
        return store.vaultState()
      },
      createVault: async (pass) => {
        if (pass.length < PASSPHRASE_MIN) return { ok: false, error: `Mật khẩu cần ít nhất ${PASSPHRASE_MIN} ký tự.` }
        await ready()
        await store.createVault(pass)
        return { ok: true }
      },
      unlock: async (pass) => {
        await ready()
        return (await store.unlock(pass)) ? { ok: true } : { ok: false, error: 'Mật khẩu chưa đúng.' }
      },
      lock: () => store.lock(),
      resetVault: async () => {
        await ready()
        await store.resetVault()
      },
      getCorsProxy,
      setCorsProxy
    },
    getInfo: async () => ({ name: APP_NAME, version: pkg.version, platform: 'web' }),
    chat: {
      setLayout: () => undefined,
      command: async () => undefined,
      getStates: async () => [],
      onState: () => () => undefined,
      importCookies: async () => ({ ok: false, error: 'Bản web không nhúng được trang chat nên không dùng cookie.' }),
      clearCookies: async () => false
    },
    clipboard: {
      writeText: async (text) => {
        try {
          await navigator.clipboard.writeText(text)
          return true
        } catch {
          return false
        }
      },
      readText: async () => {
        try {
          return await navigator.clipboard.readText()
        } catch {
          return ''
        }
      }
    },
    ai: {
      status: async () => {
        await ready()
        return store.status()
      },
      setKey: async (conn, raw) => {
        await ready()
        const key = cleanKey(raw)
        if (!key) return { ok: false, error: 'Khóa không hợp lệ: khóa phải liền một dải, không có dấu cách.' }
        try {
          await store.setKey(conn, key)
          return { ok: true }
        } catch (err) {
          return fail(err)
        }
      },
      clearKey: async (conn) => {
        await ready()
        await store.clearKey(conn)
        return { ok: true }
      },
      test: async (conn) => {
        await ready()
        return client.test(conn)
      },
      addRelay: async (input) => {
        await ready()
        const name = cleanName(input.name)
        const baseUrl = cleanBaseUrl(input.baseUrl)
        if (!name) return { ok: false, error: 'Tên không hợp lệ (tối đa 40 ký tự).' }
        if (!baseUrl) return { ok: false, error: 'Địa chỉ gốc phải bắt đầu bằng https:// và không có dấu ? hay #.' }
        if (!isRelayCompat(input.compat)) return { ok: false, error: 'Kiểu API không hợp lệ.' }
        const relays = store.getSettings().relays
        if (relays.length >= MAX_RELAYS) return { ok: false, error: `Tối đa ${MAX_RELAYS} bên trung gian.` }
        const id = makeRelayId(
          name,
          relays.map((x) => x.id)
        )
        await store.update((st) => {
          st.relays.push({ id, name, compat: input.compat, baseUrl })
        })
        return { ok: true, id }
      },
      updateRelay: async (id, input) => {
        await ready()
        const baseUrl = cleanBaseUrl(input.baseUrl)
        if (!baseUrl) return { ok: false, error: 'Địa chỉ gốc phải bắt đầu bằng https:// và không có dấu ? hay #.' }
        if (!isRelayCompat(input.compat)) return { ok: false, error: 'Kiểu API không hợp lệ.' }
        await store.update((st) => {
          const relay = st.relays.find((x) => x.id === id)
          if (!relay) return
          if (relay.baseUrl !== baseUrl || relay.compat !== input.compat) delete st.models[id]
          relay.baseUrl = baseUrl
          relay.compat = input.compat
        })
        return { ok: true }
      },
      removeRelay: async (id) => {
        await ready()
        if (!id.startsWith('relay-')) return { ok: false, error: 'Không được phép' }
        await store.update((st) => {
          st.relays = st.relays.filter((x) => x.id !== id)
          delete st.models[id]
        })
        return { ok: true }
      },
      setTask: async (task, conn, model) => {
        await ready()
        if (!isAiTask(task)) return { ok: false, error: 'Việc không hợp lệ.' }
        if (!conn) {
          await store.update((st) => {
            st.tasks[task] = null
          })
          return { ok: true }
        }
        if (!store.connection(conn) || !isModelName(model)) return { ok: false, error: 'Chọn kết nối và model hợp lệ.' }
        await store.update((st) => {
          st.tasks[task] = { conn, model }
        })
        return { ok: true }
      },
      quickAsk: async (task, prompt) => {
        await ready()
        if (prompt.length > PROMPT_MAX) return { ok: false, error: 'Câu hỏi quá dài.' }
        return client.askForTask(task, { prompt, maxTokens: QUICK_MAX_TOKENS })
      },
      streamStart: async (id, target, request) => {
        await ready()
        if (running.size >= 4) return { ok: false, error: 'Đang có quá nhiều lượt gửi. Chờ một lượt xong rồi thử lại.' }
        if (!isAiTask(target.task)) return { ok: false, error: 'Việc không hợp lệ.' }
        const req = cleanAskRequest(request)
        if (typeof req === 'string') return { ok: false, error: req }
        req.maxTokens = Math.min(req.maxTokens ?? TASK_MAX_TOKENS[target.task], TASK_MAX_TOKENS[target.task])
        const resolved = client.resolve(target.task, target.conn, target.model)
        if (typeof resolved === 'string') return { ok: false, error: resolved }
        const controller = new AbortController()
        running.set(id, controller)
        const emit = (e: StreamEvent): void => {
          for (const l of streamListeners) l(e)
        }
        // Chạy sau khi trả lời, để giao diện kịp gắn bộ nghe như ở app Windows.
        setTimeout(() => void client.stream(id, resolved, req, controller.signal, emit, target.task).finally(() => running.delete(id)), 0)
        return { ok: true, model: resolved.model, conn: resolved.conn.id }
      },
      streamStop: async (id) => {
        const c = running.get(id)
        if (!c) return false
        c.abort()
        return true
      },
      onStream: (listener) => {
        streamListeners.add(listener)
        return () => streamListeners.delete(listener)
      }
    },
    library: {
      state: async () => {
        await ready()
        return library.snapshot()
      },
      upsertText: async (input) => {
        await ready()
        if (!input.text.trim()) return { ok: false, error: 'Nội dung không hợp lệ.' }
        return { ok: true, item: await library.upsertText(input) }
      },
      remove: async (ids) => {
        await ready()
        for (const id of ids) {
          const u = urls.get(id)
          if (u) URL.revokeObjectURL(u)
          urls.delete(id)
        }
        await library.remove(ids)
        return { ok: true }
      },
      setProject: async (ids, project) => {
        await ready()
        try {
          await library.setItemProject(ids, project)
          return { ok: true }
        } catch (err) {
          return fail(err)
        }
      },
      rename: async (id, title) => {
        await ready()
        await library.rename(id, title)
        return { ok: true }
      },
      thumb: imageUrl,
      image: imageUrl,
      saveImageAs: async (id) => {
        await ready()
        const it = library.item(id)
        const blob = await library.imageBlob(id)
        if (!it || !blob) return { ok: false, error: 'Không thấy ảnh.' }
        download(blob, it.file ?? `${id}.png`)
        return { ok: true }
      },
      copyImage: async (id) => {
        await ready()
        const blob = await library.imageBlob(id)
        if (!blob) return false
        try {
          const png = blob.type === 'image/png' ? blob : await toPng(blob)
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })])
          return true
        } catch {
          return false
        }
      },
      reveal: async () => false,
      saveImage: async (input) => {
        await ready()
        const c = cleanDrawSave(input)
        if (!c) return { ok: false, error: 'Ảnh không hợp lệ.' }
        return { ok: true, item: await library.addImage(c.png, 'image/png', c.text, c.model, c.aspect) }
      }
    },
    projects: {
      create: async (name) => {
        await ready()
        try {
          return { ok: true, project: await library.createProject(name) }
        } catch (err) {
          return fail(err)
        }
      },
      rename: async (id, name) => {
        await ready()
        await library.renameProject(id, name)
        return { ok: true }
      },
      remove: async (id) => {
        await ready()
        await library.removeProject(id)
        return { ok: true }
      },
      setActive: async (id) => {
        await ready()
        try {
          await library.setActiveProject(id)
          return { ok: true }
        } catch (err) {
          return fail(err)
        }
      }
    },
    images: {
      generate: async (input) => {
        await ready()
        if (!isGeminiImageModel(input.model)) return { ok: false, error: 'Model tạo ảnh không hợp lệ.' }
        if (!isImageAspect(input.aspect)) return { ok: false, error: 'Khổ ảnh không hợp lệ.' }
        const prompt = input.prompt.trim()
        if (!prompt) return { ok: false, error: 'Prompt đang trống.' }
        const results = await client.generateImages(input.model, prompt, input.aspect, input.count, input.refs)
        const items: LibraryItem[] = []
        const errors: string[] = []
        for (const r of results) {
          if (r.ok) items.push(await library.addImage(r.bytes, r.mediaType, prompt, input.model, input.aspect))
          else errors.push(r.error)
        }
        if (items.length === 0) return { ok: false, error: errors[0] ?? 'Không tạo được ảnh.' }
        return { ok: true, items, errors: [...new Set(errors)] }
      }
    },
    cost: {
      data: async () => {
        await ready()
        return ledger.data()
      },
      setPrice: async (conn, model, price) => {
        await ready()
        const p = price === null ? null : cleanPrice({ ...price, source: 'manual' })
        if (price !== null && !p) return { ok: false, error: 'Giá không hợp lệ.' }
        await ledger.setPrice(conn, model, p)
        return { ok: true }
      },
      clear: async () => {
        await ready()
        await ledger.clear()
        return { ok: true }
      }
    },
    code: webCodeApi,
    fonts: webFontsApi,
    novels: webNovelsApi,
    storage: {
      scan: async (): Promise<StorageReport> => {
        await ready()
        const snap = library.snapshot()
        const referenced = new Set(snap.items.filter((i) => i.file).map((i) => `img:${i.file}`))
        let orphanBytes = 0
        let orphanCount = 0
        for (const k of await idbKeys('img:')) {
          if (referenced.has(k)) continue
          orphanCount++
          orphanBytes += (await idbGet<Blob>(k))?.size ?? 0
        }
        let undoBytes = 0
        const projects = await webCodeApi.list()
        for (const p of projects) undoBytes += JSON.stringify((await idbGet(`code:${p.id}:undo`)) ?? []).length * 2
        const loose = snap.items.filter((i) => i.kind === 'image' && !i.project)
        let looseBytes = 0
        for (const i of loose) looseBytes += (await idbGet<Blob>(`img:${i.file}`))?.size ?? 0
        const groups: CleanGroup[] = [
          {
            id: 'orphan-images',
            label: 'Ảnh thừa',
            detail: 'Ảnh trong bộ nhớ trình duyệt mà không còn mục nào trong Thư viện dùng tới.',
            bytes: orphanBytes,
            count: orphanCount,
            risky: false
          },
          {
            id: 'code-undo',
            label: 'Lịch sử Hoàn tác của dự án code',
            detail: 'Bản cũ của file để bấm Hoàn tác. Xóa thì không Hoàn tác được các lần sửa trước; file hiện tại giữ nguyên.',
            bytes: undoBytes,
            count: projects.length,
            risky: true
          },
          {
            id: 'loose-images',
            label: 'Ảnh trong Thư viện chưa thuộc dự án nào',
            detail: 'Đây là ảnh anh đã tạo. Xóa là mất hẳn khỏi Thư viện. Chỉ chọn khi chắc không cần.',
            bytes: looseBytes,
            count: loose.length,
            risky: true
          }
        ]
        const est = navigator.storage?.estimate ? await navigator.storage.estimate() : {}
        return { groups, usage: [{ label: 'Bản web đang dùng trong trình duyệt này', bytes: est.usage ?? 0 }], ...(est.quota ? { quota: est.quota } : {}) }
      },
      clean: async (ids: CleanGroupId[]) => {
        await ready()
        const before = await (window.api as AppApi).storage.scan()
        const size = new Map((before?.groups ?? []).map((g) => [g.id, g.bytes]))
        let freed = 0
        if (ids.includes('orphan-images')) {
          const referenced = new Set(
            library
              .snapshot()
              .items.filter((i) => i.file)
              .map((i) => `img:${i.file}`)
          )
          for (const k of await idbKeys('img:')) if (!referenced.has(k)) await idbDel(k)
          freed += size.get('orphan-images') ?? 0
        }
        if (ids.includes('code-undo')) {
          for (const p of await webCodeApi.list()) await idbSet(`code:${p.id}:undo`, [])
          freed += size.get('code-undo') ?? 0
        }
        if (ids.includes('loose-images')) {
          const loose = library
            .snapshot()
            .items.filter((i) => i.kind === 'image' && !i.project)
            .map((i) => i.id)
          if (loose.length) await library.remove(loose)
          freed += size.get('loose-images') ?? 0
        }
        return { ok: true as const, freed, errors: [] }
      }
    },
    files: {
      saveAs: async (name, kind, bytes) => {
        const types = {
          docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          md: 'text/markdown;charset=utf-8',
          txt: 'text/plain;charset=utf-8',
          zip: 'application/zip',
          png: 'image/png',
          svg: 'image/svg+xml'
        }
        download(new Blob([bytes as BlobPart], { type: types[kind] }), `${name}.${kind}`)
        return { ok: true, path: `thư mục Tải về (${name}.${kind})` }
      }
    },
    ...webLicenseApi(),
    onShortcut: () => () => undefined
  }
}

async function toPng(blob: Blob): Promise<Blob> {
  const bmp = await createImageBitmap(blob)
  const canvas = document.createElement('canvas')
  canvas.width = bmp.width
  canvas.height = bmp.height
  canvas.getContext('2d')?.drawImage(bmp, 0, 0)
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('png'))), 'image/png'))
}
