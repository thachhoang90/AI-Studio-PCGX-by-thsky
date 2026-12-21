import { readFile } from 'node:fs/promises'
import {
  allConnections,
  defaultAiSettings,
  keyTail,
  parseAiSettings,
  type AiSettings,
  type AiStatus,
  type Connection
} from '../shared/ai'
import { writeJsonAtomic } from './jsonFile'

// Lưu khóa API và thiết lập kết nối trên máy.
// Khóa được mã hóa bằng cơ chế của hệ điều hành (trên Windows là DPAPI, gắn với tài khoản
// Windows của anh), nên chép file sang máy khác hay tài khoản khác thì không giải mã được.
// Khóa đầy đủ chỉ nằm trong tiến trình chính, không bao giờ gửi sang giao diện.
// Không dùng Electron trực tiếp để chạy được bài thử tự động.

export interface Cipher {
  available: () => Promise<boolean>
  encrypt: (text: string) => Promise<Buffer>
  /** reEncrypt: hệ điều hành đã đổi khóa mã hóa, nên mã hóa lại và ghi lại. */
  decrypt: (data: Buffer) => Promise<{ text: string; reEncrypt: boolean }>
}

interface StoreFile {
  version: 1
  settings: AiSettings
  /** Khóa đã mã hóa, dạng base64, theo mã kết nối. */
  keys: Record<string, string>
}

export class AiStore {
  private settings: AiSettings = defaultAiSettings()
  private encrypted: Record<string, string> = {}
  private keys: Record<string, string> = {}
  private loaded = false
  private encryptOk = false
  private queue: Promise<void> = Promise.resolve()

  constructor(
    private readonly file: string,
    private readonly cipher: Cipher
  ) {}

  async load(): Promise<void> {
    if (this.loaded) return
    this.loaded = true
    try {
      this.encryptOk = await this.cipher.available()
    } catch {
      this.encryptOk = false
    }
    let json: unknown
    try {
      json = JSON.parse(await readFile(this.file, 'utf8'))
    } catch {
      return
    }
    const root = json !== null && typeof json === 'object' ? (json as Record<string, unknown>) : {}
    this.settings = parseAiSettings(root['settings'])
    const keys = root['keys'] !== null && typeof root['keys'] === 'object' ? (root['keys'] as Record<string, unknown>) : {}
    let resave = false
    for (const conn of this.connections()) {
      const value = keys[conn.id]
      if (typeof value !== 'string' || value.length === 0) continue
      this.encrypted[conn.id] = value
      if (!this.encryptOk) continue
      try {
        const { text, reEncrypt } = await this.cipher.decrypt(Buffer.from(value, 'base64'))
        this.keys[conn.id] = text
        if (reEncrypt) {
          this.encrypted[conn.id] = (await this.cipher.encrypt(text)).toString('base64')
          resave = true
        }
      } catch {
        // Khóa mã hóa ở tài khoản hay máy khác: coi như chưa có, anh nhập lại.
        delete this.encrypted[conn.id]
        delete this.keys[conn.id]
      }
    }
    if (resave) await this.save()
  }

  canEncrypt(): boolean {
    return this.encryptOk
  }

  connections(): Connection[] {
    return allConnections(this.settings.relays)
  }

  connection(id: string): Connection | null {
    return this.connections().find((c) => c.id === id) ?? null
  }

  hasKey(id: string): boolean {
    return typeof this.keys[id] === 'string' && this.keys[id] !== ''
  }

  /** Chỉ tiến trình chính gọi, để gửi yêu cầu. */
  getKey(id: string): string | null {
    return this.keys[id] ?? null
  }

  getSettings(): AiSettings {
    return structuredClone(this.settings)
  }

  status(): AiStatus {
    return {
      canEncrypt: this.canEncrypt(),
      connections: this.connections().map((c) => ({
        ...c,
        hasKey: this.hasKey(c.id),
        tail: this.hasKey(c.id) ? keyTail(this.keys[c.id] as string) : '',
        models: [...(this.settings.models[c.id] ?? [])]
      })),
      tasks: structuredClone(this.settings.tasks)
    }
  }

  async setKey(id: string, key: string): Promise<void> {
    if (!this.connection(id)) throw new Error('Không có kết nối này.')
    if (!this.encryptOk) throw new Error('Máy này chưa mã hóa được khóa nên tôi không lưu.')
    this.encrypted[id] = (await this.cipher.encrypt(key)).toString('base64')
    this.keys[id] = key
    await this.save()
  }

  async clearKey(id: string): Promise<void> {
    delete this.encrypted[id]
    delete this.keys[id]
    await this.update((s) => {
      delete s.models[id]
    })
  }

  /** Sửa thiết lập; sau đó đọc lại qua bộ kiểm tra để bỏ giá trị sai. Kết nối bị xóa thì xóa luôn khóa. */
  async update(change: (s: AiSettings) => void): Promise<void> {
    const next = structuredClone(this.settings)
    change(next)
    this.settings = parseAiSettings(next)
    const ids = new Set(this.connections().map((c) => c.id))
    for (const id of Object.keys(this.encrypted)) {
      if (!ids.has(id)) {
        delete this.encrypted[id]
        delete this.keys[id]
      }
    }
    await this.save()
  }

  private save(): Promise<void> {
    const data: StoreFile = { version: 1, settings: structuredClone(this.settings), keys: { ...this.encrypted } }
    // Ghi lần lượt, để hai lần bấm sát nhau không ghi đè lẫn nhau.
    this.queue = this.queue.catch(() => undefined).then(() => writeJsonAtomic(this.file, data))
    return this.queue
  }
}
