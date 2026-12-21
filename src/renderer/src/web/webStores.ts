import { LEDGER_MAX, cleanLedgerEntry, cleanPrice, priceKey, type LedgerEntry, type ModelPrice, type PriceTable } from '../../../shared/cost'
import { LIBRARY_MAX, PROJECTS_MAX, TEXT_ITEM_MAX, cleanLibrary, cleanTitle, type LibraryItem, type LibraryState, type Project, type TextItemInput } from '../../../shared/library'
import { idbDel, idbGet, idbSet } from './idb'

// Sổ chi phí và Thư viện của bản web, lưu trong trình duyệt. Ảnh lưu thành Blob riêng từng ảnh.

export class WebLedger {
  private entries: LedgerEntry[] = []
  private prices: PriceTable = {}
  private loaded: Promise<void> | null = null
  private timer: ReturnType<typeof setTimeout> | undefined

  load(): Promise<void> {
    if (!this.loaded) {
      this.loaded = (async () => {
        const root = ((await idbGet('cost')) ?? {}) as Record<string, unknown>
        this.entries = (Array.isArray(root['entries']) ? root['entries'] : []).map(cleanLedgerEntry).filter((e): e is LedgerEntry => e !== null).slice(-LEDGER_MAX)
        const p = root['prices'] !== null && typeof root['prices'] === 'object' ? (root['prices'] as Record<string, unknown>) : {}
        for (const [k, v] of Object.entries(p)) {
          const c = cleanPrice(v)
          if (c) this.prices[k] = c
        }
      })()
    }
    return this.loaded
  }

  data(): { entries: LedgerEntry[]; prices: PriceTable } {
    return { entries: [...this.entries], prices: { ...this.prices } }
  }

  record(e: Omit<LedgerEntry, 'at'>): void {
    this.entries.push({ ...e, at: Date.now() })
    if (this.entries.length > LEDGER_MAX) this.entries = this.entries.slice(-LEDGER_MAX)
    clearTimeout(this.timer)
    this.timer = setTimeout(() => void this.save(), 800)
  }

  async setPrice(conn: string, model: string, price: ModelPrice | null): Promise<void> {
    const key = priceKey(conn, model)
    if (price) this.prices[key] = price
    else delete this.prices[key]
    await this.save()
  }

  async setAutoPrices(conn: string, list: readonly { model: string; input: number; output: number }[]): Promise<void> {
    for (const p of list) {
      const key = priceKey(conn, p.model)
      if (this.prices[key]?.source === 'manual') continue
      this.prices[key] = { input: p.input, output: p.output, image: 0, source: 'auto' }
    }
    await this.save()
  }

  async clear(): Promise<void> {
    this.entries = []
    await this.save()
  }

  save(): Promise<void> {
    clearTimeout(this.timer)
    return idbSet('cost', { version: 1, entries: this.entries, prices: this.prices })
  }
}

const EXT: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }

export class WebLibrary {
  private state: LibraryState = { items: [], projects: [], activeProject: '' }
  private loaded: Promise<void> | null = null

  load(): Promise<void> {
    if (!this.loaded) {
      this.loaded = (async () => {
        this.state = cleanLibrary(await idbGet('library'))
      })()
    }
    return this.loaded
  }

  snapshot(): LibraryState {
    return structuredClone(this.state)
  }

  private newId(prefix: string): string {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
  }

  private save(): Promise<void> {
    return idbSet('library', { version: 1, ...this.state })
  }

  private async trim(): Promise<void> {
    if (this.state.items.length <= LIBRARY_MAX) return
    const sorted = [...this.state.items].sort((a, b) => b.updatedAt - a.updatedAt)
    for (const d of sorted.slice(LIBRARY_MAX)) if (d.file) await idbDel(`img:${d.file}`)
    this.state.items = sorted.slice(0, LIBRARY_MAX)
  }

  async upsertText(input: TextItemInput): Promise<LibraryItem> {
    const now = Date.now()
    const text = input.text.slice(0, TEXT_ITEM_MAX)
    const existing = input.sourceId ? this.state.items.find((i) => i.sourceId === input.sourceId && i.kind === input.kind) : undefined
    if (existing) {
      existing.text = text
      existing.title = cleanTitle(input.title) || existing.title
      existing.model = input.model || existing.model
      existing.updatedAt = now
      await this.save()
      return { ...existing }
    }
    const item: LibraryItem = {
      id: this.newId(input.kind === 'script' ? 'kb' : input.kind === 'prompt' ? 'pr' : 'hn'),
      kind: input.kind,
      title: cleanTitle(input.title) || 'Chưa đặt tên',
      project: this.state.activeProject,
      createdAt: now,
      updatedAt: now,
      model: input.model,
      text,
      ...(input.sourceId ? { sourceId: input.sourceId } : {})
    }
    this.state.items.push(item)
    await this.trim()
    await this.save()
    return { ...item }
  }

  async addImage(bytes: Uint8Array, mediaType: string, prompt: string, model: string, aspect: string): Promise<LibraryItem> {
    const now = Date.now()
    const id = this.newId('anh')
    const file = `${id}.${EXT[mediaType] ?? 'png'}`
    await idbSet(`img:${file}`, new Blob([bytes as BlobPart], { type: mediaType }))
    const item: LibraryItem = {
      id,
      kind: 'image',
      title: cleanTitle(prompt).slice(0, 80) || 'Ảnh',
      project: this.state.activeProject,
      createdAt: now,
      updatedAt: now,
      model,
      text: prompt.slice(0, TEXT_ITEM_MAX),
      file,
      aspect
    }
    this.state.items.push(item)
    await this.trim()
    await this.save()
    return { ...item }
  }

  item(id: string): LibraryItem | undefined {
    return this.state.items.find((i) => i.id === id)
  }

  async imageBlob(id: string): Promise<Blob | null> {
    const it = this.item(id)
    if (!it?.file) return null
    return ((await idbGet<Blob>(`img:${it.file}`)) ?? null) as Blob | null
  }

  async remove(ids: readonly string[]): Promise<void> {
    const set = new Set(ids)
    for (const it of this.state.items) if (set.has(it.id) && it.file) await idbDel(`img:${it.file}`)
    this.state.items = this.state.items.filter((i) => !set.has(i.id))
    await this.save()
  }

  async setItemProject(ids: readonly string[], project: string): Promise<void> {
    if (project && !this.state.projects.some((p) => p.id === project)) throw new Error('Không có dự án này.')
    const set = new Set(ids)
    for (const it of this.state.items) if (set.has(it.id)) it.project = project
    await this.save()
  }

  async rename(id: string, title: string): Promise<void> {
    const it = this.item(id)
    const t = cleanTitle(title)
    if (!it || !t) return
    it.title = t
    it.updatedAt = Date.now()
    await this.save()
  }

  async createProject(name: string): Promise<Project> {
    const n = cleanTitle(name)
    if (!n) throw new Error('Tên dự án đang trống.')
    if (this.state.projects.length >= PROJECTS_MAX) throw new Error(`Tối đa ${PROJECTS_MAX} dự án.`)
    const p: Project = { id: this.newId('da'), name: n, createdAt: Date.now() }
    this.state.projects.push(p)
    await this.save()
    return { ...p }
  }

  async renameProject(id: string, name: string): Promise<void> {
    const p = this.state.projects.find((x) => x.id === id)
    const n = cleanTitle(name)
    if (!p || !n) return
    p.name = n
    await this.save()
  }

  async removeProject(id: string): Promise<void> {
    this.state.projects = this.state.projects.filter((p) => p.id !== id)
    for (const it of this.state.items) if (it.project === id) it.project = ''
    if (this.state.activeProject === id) this.state.activeProject = ''
    await this.save()
  }

  async setActiveProject(id: string): Promise<void> {
    if (id && !this.state.projects.some((p) => p.id === id)) throw new Error('Không có dự án này.')
    this.state.activeProject = id
    await this.save()
  }
}
