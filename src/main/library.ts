import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  LIBRARY_MAX,
  PROJECTS_MAX,
  TEXT_ITEM_MAX,
  cleanLibrary,
  cleanTitle,
  type LibraryItem,
  type LibraryState,
  type Project,
  type TextItemInput
} from '../shared/library'
import { writeJsonAtomic } from './jsonFile'

// Thư viện trên máy: file thu-vien.json giữ danh sách, ảnh nằm trong thư mục anh/ bên cạnh.
// Không dùng Electron trực tiếp để chạy được bài thử tự động.

const EXT: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }

export class LibraryStore {
  private state: LibraryState = { items: [], projects: [], activeProject: '' }
  private loaded = false
  private queue: Promise<void> = Promise.resolve()

  constructor(
    private readonly dir: string,
    private readonly now: () => number = Date.now
  ) {}

  /** Thư mục chứa thu-vien.json và thư mục ảnh. */
  get root(): string {
    return this.dir
  }

  /** Chờ các lần ghi đang chạy xong (trước khi chuyển thư mục). */
  idle(): Promise<void> {
    return this.queue.catch(() => undefined)
  }

  get imageDir(): string {
    return join(this.dir, 'anh')
  }

  async load(): Promise<void> {
    if (this.loaded) return
    this.loaded = true
    try {
      this.state = cleanLibrary(JSON.parse(await readFile(join(this.dir, 'thu-vien.json'), 'utf8')))
    } catch {
      this.state = { items: [], projects: [], activeProject: '' }
    }
  }

  snapshot(): LibraryState {
    return structuredClone(this.state)
  }

  private newId(prefix: string): string {
    return `${prefix}-${this.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
  }

  private save(): Promise<void> {
    const data = { version: 1, ...this.state }
    this.queue = this.queue.catch(() => undefined).then(() => writeJsonAtomic(join(this.dir, 'thu-vien.json'), data))
    return this.queue
  }

  /** Giữ tối đa LIBRARY_MAX mục: bỏ mục cũ nhất (và file ảnh của nó). */
  private async trim(): Promise<void> {
    if (this.state.items.length <= LIBRARY_MAX) return
    const sorted = [...this.state.items].sort((a, b) => b.updatedAt - a.updatedAt)
    const drop = sorted.slice(LIBRARY_MAX)
    this.state.items = sorted.slice(0, LIBRARY_MAX)
    for (const d of drop) if (d.file) await rm(join(this.imageDir, d.file), { force: true })
  }

  /** Thêm hoặc cập nhật mục chữ. Có sourceId thì cập nhật mục cũ cùng nguồn. */
  async upsertText(input: TextItemInput): Promise<LibraryItem> {
    const now = this.now()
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
    const now = this.now()
    const id = this.newId('anh')
    const file = `${id}.${EXT[mediaType] ?? 'png'}`
    await mkdir(this.imageDir, { recursive: true })
    await writeFile(join(this.imageDir, file), bytes)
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

  imagePath(id: string): string | null {
    const it = this.item(id)
    return it?.file ? join(this.imageDir, it.file) : null
  }

  async remove(ids: readonly string[]): Promise<void> {
    const set = new Set(ids)
    for (const it of this.state.items) if (set.has(it.id) && it.file) await rm(join(this.imageDir, it.file), { force: true })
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
    it.updatedAt = this.now()
    await this.save()
  }

  async createProject(name: string): Promise<Project> {
    const n = cleanTitle(name)
    if (!n) throw new Error('Tên dự án đang trống.')
    if (this.state.projects.length >= PROJECTS_MAX) throw new Error(`Tối đa ${PROJECTS_MAX} dự án.`)
    const p: Project = { id: this.newId('da'), name: n, createdAt: this.now() }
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

  /** Xóa dự án; các mục trong đó vẫn giữ, chỉ bỏ gom. */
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
