import { app, net, safeStorage } from 'electron'
import { join } from 'node:path'
import { AiClient, type Fetcher } from '../shared/aiClient'
import { AiStore, type Cipher } from './aiStore'
import { Ledger } from './ledger'
import { LibraryStore } from './library'
import { folderOf } from './storagePaths'

// Các phần lưu trữ và gửi API của tiến trình chính, tạo một lần khi cần đến.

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

export interface Services {
  store: AiStore
  client: AiClient
  library: LibraryStore
  ledger: Ledger
}

let made: Services | null = null

export async function services(): Promise<Services> {
  if (!made) {
    const dir = app.getPath('userData')
    const store = new AiStore(join(dir, 'khoa-api.json'), cipher)
    const ledger = new Ledger(join(dir, 'chi-phi.json'))
    const library = new LibraryStore(folderOf('library'))
    const client = new AiClient(store, fetcher, Date.now, {
      onUsage: (e) => ledger.record(e),
      onPrices: (conn, prices) => void ledger.setAutoPrices(conn, prices)
    })
    made = { store, client, library, ledger }
  }
  await Promise.all([made.store.load(), made.ledger.load(), made.library.load()])
  return made
}

/** Đổi thư mục Thư viện: chờ ghi xong, rồi mở Thư viện ở thư mục mới. */
export async function switchLibrary(dir: string): Promise<void> {
  const s = await services()
  await s.library.idle()
  s.library = new LibraryStore(dir)
  await s.library.load()
}

/** Ghi nốt sổ chi phí trước khi tắt app. */
export async function flushServices(): Promise<void> {
  await made?.ledger.save()
}
