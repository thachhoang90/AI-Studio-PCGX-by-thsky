import { CODE_FILES_MAX, CODE_FILE_MAX, cleanCodePath, projectSlug, type CodeFile, type CodeTurn } from '../../../shared/codeAgent'
import { UNDO_MAX, cleanTurns, isProjectId, type CodeApi, type CodeChange, type CodeProject, type UndoStep } from '../../../shared/codeProject'
import { idbDel, idbGet, idbSet } from './idb'

// Dự án code của bản web: lưu trong trình duyệt, cùng cách làm với bản Windows (file, hoàn tác, trò chuyện).

interface Meta {
  id: string
  name: string
  createdAt: number
  updatedAt: number
}

async function metas(): Promise<Meta[]> {
  return ((await idbGet<Meta[]>('code:list')) ?? []).filter((m) => m && isProjectId(m.id))
}

async function filesOf(id: string): Promise<Record<string, string>> {
  return (await idbGet<Record<string, string>>(`code:${id}:files`)) ?? {}
}

async function touch(id: string): Promise<void> {
  const list = await metas()
  const m = list.find((x) => x.id === id)
  if (m) {
    m.updatedAt = Date.now()
    await idbSet('code:list', list)
  }
}

let queue: Promise<unknown> = Promise.resolve()
function serial<T>(fn: () => Promise<T>): Promise<T> {
  const next = queue.catch(() => undefined).then(fn)
  queue = next
  return next
}

export const webCodeApi: CodeApi = {
  rootDir: async () => '',
  list: async () => {
    const out: CodeProject[] = []
    for (const m of await metas()) out.push({ ...m, fileCount: Object.keys(await filesOf(m.id)).length })
    return out.sort((a, b) => b.updatedAt - a.updatedAt)
  },
  create: (name) =>
    serial(async () => {
      const clean = name.replace(/\s+/g, ' ').trim().slice(0, 80)
      if (!clean) return { ok: false as const, error: 'Tên dự án đang trống.' }
      const list = await metas()
      const base = projectSlug(clean)
      let id = base
      for (let n = 2; list.some((m) => m.id === id); n++) id = `${base}-${n}`.slice(0, 48)
      const now = Date.now()
      const meta: Meta = { id, name: clean, createdAt: now, updatedAt: now }
      await idbSet('code:list', [...list, meta])
      return { ok: true as const, project: { ...meta, fileCount: 0 } }
    }),
  remove: (id) =>
    serial(async () => {
      const list = await metas()
      if (!list.some((m) => m.id === id)) return { ok: false as const, error: 'Không thấy dự án này.' }
      await idbSet(
        'code:list',
        list.filter((m) => m.id !== id)
      )
      for (const k of ['files', 'undo', 'chat']) await idbDel(`code:${id}:${k}`)
      return { ok: true as const }
    }),
  files: async (id) =>
    Object.entries(await filesOf(id))
      .map(([path, c]) => ({ path, size: new Blob([c]).size }))
      .sort((a, b) => a.path.localeCompare(b.path)),
  readAll: async (id) =>
    Object.entries(await filesOf(id))
      .map(([path, content]): CodeFile => ({ path, content }))
      .sort((a, b) => a.path.localeCompare(b.path)),
  apply: (id, changes: CodeChange[], note) =>
    serial(async () => {
      if (!(await metas()).some((m) => m.id === id)) return { ok: false as const, error: 'Không thấy dự án này.' }
      const files = await filesOf(id)
      const before: Record<string, string | null> = {}
      for (const c of changes) {
        if (cleanCodePath(c.path) !== c.path) return { ok: false as const, error: `Tên file không hợp lệ: ${String(c.path).slice(0, 80)}` }
        if (c.content !== null && c.content.length > CODE_FILE_MAX) return { ok: false as const, error: `File ${c.path} quá lớn.` }
        before[c.path] = files[c.path] ?? null
      }
      const adding = changes.filter((c) => c.content !== null && !(c.path in files)).length
      if (Object.keys(files).length + adding > CODE_FILES_MAX) return { ok: false as const, error: `Dự án tối đa ${CODE_FILES_MAX} file.` }
      const undo = ((await idbGet<UndoStep[]>(`code:${id}:undo`)) ?? []).concat({ at: Date.now(), note: note.slice(0, 200), before }).slice(-UNDO_MAX)
      for (const c of changes) {
        if (c.content === null) delete files[c.path]
        else files[c.path] = c.content
      }
      await idbSet(`code:${id}:undo`, undo)
      await idbSet(`code:${id}:files`, files)
      await touch(id)
      return { ok: true as const, undo: undo.length, before }
    }),
  undo: (id) =>
    serial(async () => {
      const undo = (await idbGet<UndoStep[]>(`code:${id}:undo`)) ?? []
      const step = undo.pop()
      if (!step) return { ok: false as const, error: 'Không còn gì để hoàn tác.' }
      const files = await filesOf(id)
      for (const [p, content] of Object.entries(step.before)) {
        if (content === null) delete files[p]
        else files[p] = content
      }
      await idbSet(`code:${id}:files`, files)
      await idbSet(`code:${id}:undo`, undo)
      await touch(id)
      return { ok: true as const, undo: undo.length, restored: Object.keys(step.before), note: step.note }
    }),
  undoCount: async (id) => ((await idbGet<UndoStep[]>(`code:${id}:undo`)) ?? []).length,
  loadChat: async (id) => cleanTurns(await idbGet<CodeTurn[]>(`code:${id}:chat`)),
  saveChat: async (id, turns) => {
    await idbSet(`code:${id}:chat`, cleanTurns(turns))
    return { ok: true as const }
  }
}
