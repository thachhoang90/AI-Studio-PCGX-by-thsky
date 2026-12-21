import { allConnections, defaultAiSettings, keyTail, parseAiSettings, type AiSettings, type AiStatus, type Connection } from '../../../shared/ai'
import type { KeySource } from '../../../shared/aiClient'
import { idbDel, idbGet, idbSet } from './idb'
import { createVault, isVaultFile, open, seal, unlockVault, type VaultFile } from './vault'

export type VaultState = 'none' | 'locked' | 'open'

// Thiết lập và khóa API của bản web. Khóa được mã hóa bằng mật khẩu anh đặt; khóa đã giải mã chỉ nằm
// trong bộ nhớ của trang, đóng thẻ là mất, mở lại phải nhập mật khẩu.

export class WebAiStore implements KeySource {
  private settings: AiSettings = defaultAiSettings()
  private vault: VaultFile | null = null
  private cryptoKey: CryptoKey | null = null
  private keys: Record<string, string> = {}
  private loaded: Promise<void> | null = null

  load(): Promise<void> {
    if (!this.loaded) {
      this.loaded = (async () => {
        this.settings = parseAiSettings(await idbGet('ai:settings'))
        const v = await idbGet('ai:vault')
        this.vault = isVaultFile(v) ? v : null
      })()
    }
    return this.loaded
  }

  vaultState(): VaultState {
    if (!this.vault) return 'none'
    return this.cryptoKey ? 'open' : 'locked'
  }

  async createVault(passphrase: string): Promise<void> {
    const { file, key } = await createVault(passphrase)
    this.vault = file
    this.cryptoKey = key
    this.keys = {}
    await idbSet('ai:vault', file)
  }

  async unlock(passphrase: string): Promise<boolean> {
    if (!this.vault) return false
    const key = await unlockVault(this.vault, passphrase)
    if (!key) return false
    const keys: Record<string, string> = {}
    for (const [id, sealed] of Object.entries(this.vault.keys)) {
      try {
        keys[id] = await open(key, sealed)
      } catch {
        // Bỏ khóa hỏng, anh nhập lại.
      }
    }
    this.cryptoKey = key
    this.keys = keys
    return true
  }

  lock(): void {
    this.cryptoKey = null
    this.keys = {}
  }

  /** Quên mật khẩu: xóa két cùng mọi khóa đã cất. */
  async resetVault(): Promise<void> {
    this.vault = null
    this.cryptoKey = null
    this.keys = {}
    await idbDel('ai:vault')
  }

  lockedMessage(): string | null {
    return this.vaultState() === 'locked' ? 'Khóa API đang được khóa bằng mật khẩu. Vào Cài đặt khóa API, nhập mật khẩu để mở.' : null
  }

  connections(): Connection[] {
    return allConnections(this.settings.relays)
  }

  connection(id: string): Connection | null {
    return this.connections().find((c) => c.id === id) ?? null
  }

  getKey(id: string): string | null {
    return this.keys[id] ?? null
  }

  getSettings(): AiSettings {
    return structuredClone(this.settings)
  }

  private storedKey(id: string): boolean {
    return !!this.vault?.keys[id]
  }

  status(): AiStatus {
    return {
      canEncrypt: this.vaultState() === 'open',
      connections: this.connections().map((c) => ({
        ...c,
        hasKey: this.storedKey(c.id),
        tail: this.keys[c.id] ? keyTail(this.keys[c.id] as string) : this.storedKey(c.id) ? '(đang khóa)' : '',
        models: [...(this.settings.models[c.id] ?? [])]
      })),
      tasks: structuredClone(this.settings.tasks)
    }
  }

  async setKey(id: string, key: string): Promise<void> {
    if (!this.connection(id)) throw new Error('Không có kết nối này.')
    if (!this.vault || !this.cryptoKey) throw new Error('Đặt hoặc nhập mật khẩu két khóa ở đầu trang Cài đặt trước.')
    this.vault.keys[id] = await seal(this.cryptoKey, key)
    this.keys[id] = key
    await idbSet('ai:vault', this.vault)
  }

  async clearKey(id: string): Promise<void> {
    if (this.vault) {
      delete this.vault.keys[id]
      await idbSet('ai:vault', this.vault)
    }
    delete this.keys[id]
    await this.update((s) => {
      delete s.models[id]
    })
  }

  async update(change: (s: AiSettings) => void): Promise<void> {
    const next = structuredClone(this.settings)
    change(next)
    this.settings = parseAiSettings(next)
    const ids = new Set(this.connections().map((c) => c.id))
    if (this.vault) {
      let changed = false
      for (const id of Object.keys(this.vault.keys)) {
        if (!ids.has(id)) {
          delete this.vault.keys[id]
          delete this.keys[id]
          changed = true
        }
      }
      if (changed) await idbSet('ai:vault', this.vault)
    }
    await idbSet('ai:settings', this.settings)
  }
}
