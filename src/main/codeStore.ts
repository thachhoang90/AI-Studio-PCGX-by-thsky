import { lstat, mkdir, readdir, readFile, realpath, rm, stat, writeFile } from 'node:fs/promises'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { CODE_FILES_MAX, CODE_FILE_MAX, cleanCodePath, projectSlug, type CodeFile, type CodeTurn } from '../shared/codeAgent'
import { UNDO_MAX, cleanTurns, isProjectId, type CodeChange, type CodeProject, type CodeResult, type UndoStep } from '../shared/codeProject'
import { writeJsonAtomic } from './jsonFile'

// Dự án code của Trợ lý code trên máy: mỗi dự án một thư mục trong Documents/AI Studio PCGX/Code.
// Trợ lý chỉ đọc, ghi file trong thư mục dự án; thông tin riêng của app nằm trong thư mục .ai-studio.
// Không dùng Electron trực tiếp để chạy được bài thử tự động.

const META = '.ai-studio'
const UNDO_BYTES_MAX = 20_000_000

interface Meta {
  name: string
  createdAt: number
  updatedAt: number
}

export class CodeStore {
  private queues = new Map<string, Promise<unknown>>()

  constructor(
    readonly root: string,
    private readonly now: () => number = Date.now
  ) {}

  /** Chạy lần lượt các thao tác trên cùng một dự án. */
  private serial<T>(id: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.queues.get(id) ?? Promise.resolve()
    const next = prev.catch(() => undefined).then(fn)
    this.queues.set(id, next)
    return next
  }

  private dir(id: string): string {
    if (!isProjectId(id)) throw new Error('Mã dự án không hợp lệ.')
    return join(this.root, id)
  }

  private async readMeta(id: string): Promise<Meta | null> {
    try {
      const m = JSON.parse(await readFile(join(this.dir(id), META, 'du-an.json'), 'utf8')) as Partial<Meta>
      if (typeof m.name !== 'string') return null
      return { name: m.name.slice(0, 80), createdAt: Number(m.createdAt) || 0, updatedAt: Number(m.updatedAt) || 0 }
    } catch {
      return null
    }
  }

  private async touch(id: string): Promise<void> {
    const meta = await this.readMeta(id)
    if (meta) await writeJsonAtomic(join(this.dir(id), META, 'du-an.json'), { ...meta, updatedAt: this.now() })
  }

  async list(): Promise<CodeProject[]> {
    let names: string[] = []
    try {
      names = (await readdir(this.root, { withFileTypes: true })).filter((d) => d.isDirectory() && isProjectId(d.name)).map((d) => d.name)
    } catch {
      return []
    }
    const out: CodeProject[] = []
    for (const id of names) {
      const meta = await this.readMeta(id)
      if (!meta) continue
      out.push({ id, ...meta, fileCount: (await this.files(id)).length })
    }
    return out.sort((a, b) => b.updatedAt - a.updatedAt)
  }

  async create(name: string): Promise<CodeResult<{ project: CodeProject }>> {
    const clean = name.replace(/\s+/g, ' ').trim().slice(0, 80)
    if (!clean) return { ok: false, error: 'Tên dự án đang trống.' }
    const base = projectSlug(clean)
    let id = base
    for (let n = 2; ; n++) {
      try {
        await stat(join(this.root, id))
        id = `${base}-${n}`.slice(0, 48)
      } catch {
        break
      }
    }
    const now = this.now()
    await mkdir(join(this.root, id, META), { recursive: true })
    const meta: Meta = { name: clean, createdAt: now, updatedAt: now }
    await writeJsonAtomic(join(this.root, id, META, 'du-an.json'), meta)
    return { ok: true, project: { id, ...meta, fileCount: 0 } }
  }

  /** Xóa cả thư mục dự án; chỉ xóa thư mục do app tạo (có .ai-studio/du-an.json). */
  async remove(id: string): Promise<CodeResult<object>> {
    if (!(await this.readMeta(id))) return { ok: false, error: 'Không thấy dự án này.' }
    await rm(this.dir(id), { recursive: true, force: true })
    return { ok: true }
  }

  async files(id: string): Promise<{ path: string; size: number }[]> {
    const base = this.dir(id)
    const out: { path: string; size: number }[] = []
    const walk = async (dir: string, depth: number): Promise<void> => {
      if (depth > 4 || out.length >= 500) return
      let entries
      try {
        entries = await readdir(dir, { withFileTypes: true })
      } catch {
        return
      }
      for (const e of entries) {
        if (e.name.startsWith('.') || e.name === 'node_modules') continue
        const full = join(dir, e.name)
        if (e.isDirectory()) await walk(full, depth + 1)
        else if (e.isFile()) out.push({ path: relative(base, full).split(sep).join('/'), size: (await stat(full)).size })
      }
    }
    await walk(base, 1)
    return out.sort((a, b) => a.path.localeCompare(b.path))
  }

  /** Các file chữ hợp lệ của dự án (để gửi kèm cho model và xem trước). */
  async readAll(id: string): Promise<CodeFile[]> {
    const out: CodeFile[] = []
    for (const f of await this.files(id)) {
      const path = cleanCodePath(f.path)
      if (!path || f.size > CODE_FILE_MAX) continue
      out.push({ path, content: await readFile(join(this.dir(id), path), 'utf8') })
      if (out.length >= CODE_FILES_MAX) break
    }
    return out
  }

  /** Đường dẫn thật phải nằm trong thư mục dự án (chặn lối tắt trỏ ra ngoài). */
  private async safeTarget(id: string, path: string): Promise<string> {
    const base = await realpath(this.dir(id))
    const target = resolve(base, path)
    if (!target.startsWith(base + sep)) throw new Error('Đường dẫn ra ngoài thư mục dự án.')
    let parent = dirname(target)
    while (parent.length > base.length) {
      try {
        const st = await lstat(parent)
        if (st.isSymbolicLink()) throw new Error('Thư mục là lối tắt, không ghi.')
        break
      } catch (err) {
        if (err instanceof Error && err.message.includes('lối tắt')) throw err
        parent = dirname(parent)
      }
    }
    try {
      if ((await lstat(target)).isSymbolicLink()) throw new Error('File là lối tắt, không ghi.')
    } catch (err) {
      if (err instanceof Error && err.message.includes('lối tắt')) throw err
    }
    return target
  }

  private async readUndo(id: string): Promise<UndoStep[]> {
    try {
      const v = JSON.parse(await readFile(join(this.dir(id), META, 'hoan-tac.json'), 'utf8')) as unknown
      return Array.isArray(v) ? (v as UndoStep[]).filter((s) => s && typeof s === 'object' && s.before && typeof s.before === 'object') : []
    } catch {
      return []
    }
  }

  private async writeUndo(id: string, steps: UndoStep[]): Promise<void> {
    let list = steps.slice(-UNDO_MAX)
    while (list.length > 1 && JSON.stringify(list).length > UNDO_BYTES_MAX) list = list.slice(1)
    await writeJsonAtomic(join(this.dir(id), META, 'hoan-tac.json'), list)
  }

  async apply(id: string, changes: CodeChange[], note: string): Promise<CodeResult<{ undo: number; before: Record<string, string | null> }>> {
    return this.serial(id, () => this.applyNow(id, changes, note).catch((err: unknown) => ({ ok: false as const, error: err instanceof Error ? err.message : 'Không ghi được file.' })))
  }

  private async applyNow(id: string, changes: CodeChange[], note: string): Promise<CodeResult<{ undo: number; before: Record<string, string | null> }>> {
    {
      if (!(await this.readMeta(id))) return { ok: false, error: 'Không thấy dự án này.' }
      if (changes.length === 0) return { ok: false, error: 'Không có thay đổi.' }
      const existing = new Set((await this.files(id)).map((f) => f.path))
      const adding = changes.filter((c) => c.content !== null && !existing.has(c.path)).length
      if (existing.size + adding > CODE_FILES_MAX) return { ok: false, error: `Dự án tối đa ${CODE_FILES_MAX} file.` }
      const before: Record<string, string | null> = {}
      for (const c of changes) {
        const path = cleanCodePath(c.path)
        if (!path || path !== c.path) return { ok: false, error: `Tên file không hợp lệ: ${String(c.path).slice(0, 80)}` }
        if (c.content !== null && c.content.length > CODE_FILE_MAX) return { ok: false, error: `File ${path} quá lớn.` }
        const target = await this.safeTarget(id, path)
        try {
          before[path] = await readFile(target, 'utf8')
        } catch {
          before[path] = null
        }
      }
      // Lưu điểm khôi phục trước khi ghi.
      const steps = await this.readUndo(id)
      steps.push({ at: this.now(), note: note.slice(0, 200), before })
      await this.writeUndo(id, steps)
      for (const c of changes) {
        const target = await this.safeTarget(id, c.path)
        if (c.content === null) await rm(target, { force: true })
        else {
          await mkdir(dirname(target), { recursive: true })
          await writeFile(target, c.content, 'utf8')
        }
      }
      await this.touch(id)
      return { ok: true, undo: Math.min(steps.length, UNDO_MAX), before }
    }
  }

  async undo(id: string): Promise<CodeResult<{ undo: number; restored: string[]; note: string }>> {
    return this.serial(id, async () => {
      const steps = await this.readUndo(id)
      const step = steps.pop()
      if (!step) return { ok: false, error: 'Không còn gì để hoàn tác.' }
      const restored: string[] = []
      for (const [p, content] of Object.entries(step.before)) {
        const path = cleanCodePath(p)
        if (!path) continue
        const target = await this.safeTarget(id, path)
        if (content === null) await rm(target, { force: true })
        else {
          await mkdir(dirname(target), { recursive: true })
          await writeFile(target, content, 'utf8')
        }
        restored.push(path)
      }
      await this.writeUndo(id, steps)
      await this.touch(id)
      return { ok: true, undo: steps.length, restored, note: step.note }
    })
  }

  /** Xóa lịch sử Hoàn tác của một dự án (dọn dung lượng). File của dự án giữ nguyên. */
  async clearUndo(id: string): Promise<void> {
    await this.serial(id, async () => {
      if (await this.readMeta(id)) await writeJsonAtomic(join(this.dir(id), META, 'hoan-tac.json'), [])
    })
  }

  /** Đường dẫn file hoàn tác của các dự án, để ước tính dung lượng. */
  async undoFiles(): Promise<string[]> {
    return (await this.list()).map((p) => join(this.root, p.id, META, 'hoan-tac.json'))
  }

  /** Chờ các lần ghi đang chạy xong (trước khi chuyển thư mục). */
  async idle(): Promise<void> {
    await Promise.all([...this.queues.values()].map((q) => q.catch(() => undefined)))
  }

  async undoCount(id: string): Promise<number> {
    return (await this.readUndo(id)).length
  }

  async loadChat(id: string): Promise<CodeTurn[]> {
    try {
      return cleanTurns(JSON.parse(await readFile(join(this.dir(id), META, 'tro-chuyen.json'), 'utf8')))
    } catch {
      return []
    }
  }

  async saveChat(id: string, turns: CodeTurn[]): Promise<CodeResult<object>> {
    if (!(await this.readMeta(id))) return { ok: false, error: 'Không thấy dự án này.' }
    await writeJsonAtomic(join(this.dir(id), META, 'tro-chuyen.json'), cleanTurns(turns))
    return { ok: true }
  }
}
