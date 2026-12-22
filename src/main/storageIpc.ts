import { app, BrowserWindow, dialog, ipcMain, session, shell, type IpcMainInvokeEvent } from 'electron'
import { mkdir, readdir, rm } from 'node:fs/promises'
import { dirSize, hasOurData, isEmptyDir, moveCode, moveLibrary, sizeOf, tmpFiles, writable } from './storageFs'
import { basename, join } from 'node:path'
import { VENDORS } from '../shared/chat'
import {
  FOLDER_KINDS,
  isFolderKind,
  isInside,
  orphanFiles,
  resolveTarget,
  type CleanGroup,
  type CleanGroupId,
  type CleanResult,
  type FolderInfo,
  type FolderKind,
  type FolderPick,
  type MoveMode,
  type StorageReport
} from '../shared/storage'
import { codeStore } from './codeIpc'
import { services, switchLibrary } from './services'
import { folderOf, isDefaultFolder, setFolder } from './storagePaths'

// Thư mục lưu và dọn dung lượng (bản 1.0.1).

const CHAT_PARTITIONS = VENDORS.map((v) => v.partition)

function partitionDir(partition: string): string {
  return join(app.getPath('userData'), 'Partitions', partition.replace(/^persist:/, ''))
}

async function tempDirs(): Promise<string[]> {
  const lib = (await services()).library.root
  const dirs = [app.getPath('userData'), lib]
  for (const p of await codeStore().list()) dirs.push(join(codeStore().root, p.id, '.ai-studio'))
  return dirs
}

async function orphanImages(): Promise<string[]> {
  const lib = (await services()).library
  const snap = lib.snapshot()
  const referenced = new Set(snap.items.filter((i) => i.file).map((i) => i.file as string))
  let files: string[] = []
  try {
    files = (await readdir(lib.imageDir, { withFileTypes: true })).filter((e) => e.isFile()).map((e) => e.name)
  } catch {
    return []
  }
  return orphanFiles(files, referenced).map((f) => join(lib.imageDir, f))
}

async function looseImages(): Promise<{ ids: string[]; bytes: number }> {
  const lib = (await services()).library
  const items = lib.snapshot().items.filter((i) => i.kind === 'image' && !i.project)
  let bytes = 0
  for (const i of items) {
    const p = lib.imagePath(i.id)
    if (p) bytes += await sizeOf(p)
  }
  return { ids: items.map((i) => i.id), bytes }
}

async function scan(): Promise<StorageReport> {
  const groups: CleanGroup[] = []
  const def = session.defaultSession
  const appCache = (await def.getCacheSize()) + (await dirSize(join(app.getPath('userData'), 'Code Cache')))
  groups.push({ id: 'cache-app', label: 'Bộ đệm của app', detail: 'Bản lưu tạm giao diện và mã của app. Xóa an toàn, app tự tạo lại khi cần.', bytes: appCache, count: 0, risky: false })

  let chatCache = 0
  let chatAll = 0
  for (const p of CHAT_PARTITIONS) {
    chatCache += await session.fromPartition(p).getCacheSize()
    chatAll += await dirSize(partitionDir(p))
  }
  groups.push({
    id: 'cache-chat',
    label: 'Bộ đệm trang chat đăng nhập',
    detail: 'Hình, mã trang ChatGPT, Claude, Gemini lưu tạm. Xóa không mất đăng nhập; trang tải chậm hơn lần đầu.',
    bytes: chatCache,
    count: 0,
    risky: false
  })
  groups.push({
    id: 'chat-login',
    label: 'Dữ liệu đăng nhập trang chat',
    detail: 'Cookie và dữ liệu trang của ChatGPT, Claude, Gemini trong app. Xóa là đăng xuất cả ba, anh phải đăng nhập lại.',
    bytes: Math.max(0, chatAll - chatCache),
    count: 0,
    risky: true
  })

  const tmps = await tmpFiles(await tempDirs())
  let tmpBytes = 0
  for (const f of tmps) tmpBytes += await sizeOf(f)
  groups.push({ id: 'temp', label: 'Tệp tạm còn sót', detail: 'File .tmp sót lại khi app tắt đột ngột lúc đang lưu.', bytes: tmpBytes, count: tmps.length, risky: false })

  const orphans = await orphanImages()
  let orphanBytes = 0
  for (const f of orphans) orphanBytes += await sizeOf(f)
  groups.push({ id: 'orphan-images', label: 'Ảnh thừa', detail: 'File ảnh trong thư mục Thư viện mà không còn mục nào trong Thư viện dùng tới.', bytes: orphanBytes, count: orphans.length, risky: false })

  const undoFiles = await codeStore().undoFiles()
  let undoBytes = 0
  for (const f of undoFiles) undoBytes += await sizeOf(f)
  groups.push({
    id: 'code-undo',
    label: 'Lịch sử Hoàn tác của dự án code',
    detail: 'Bản cũ của file để bấm Hoàn tác. Xóa thì không Hoàn tác được các lần sửa trước; file hiện tại giữ nguyên.',
    bytes: undoBytes,
    count: undoFiles.length,
    risky: true
  })

  const loose = await looseImages()
  groups.push({
    id: 'loose-images',
    label: 'Ảnh trong Thư viện chưa thuộc dự án nào',
    detail: 'Đây là ảnh anh đã tạo. Xóa là mất hẳn khỏi Thư viện và khỏi máy. Chỉ chọn khi chắc không cần.',
    bytes: loose.bytes,
    count: loose.ids.length,
    risky: true
  })

  const usage = [
    { label: 'Thư viện', bytes: await dirSize((await services()).library.root) },
    { label: 'Dự án code', bytes: await dirSize(codeStore().root) },
    { label: 'Dữ liệu chung của app (gồm bộ đệm, trang chat)', bytes: await dirSize(app.getPath('userData')) }
  ]
  return { groups, usage }
}

async function clean(ids: CleanGroupId[], reloadChats: () => void): Promise<CleanResult> {
  const before = await scan()
  const size = new Map(before.groups.map((g) => [g.id, g.bytes]))
  let freed = 0
  const errors: string[] = []
  const run = async (id: CleanGroupId, fn: () => Promise<void>, label: string): Promise<void> => {
    if (!ids.includes(id)) return
    try {
      await fn()
      freed += size.get(id) ?? 0
    } catch (err) {
      errors.push(`${label}: ${err instanceof Error ? err.message : 'lỗi'}`)
    }
  }
  await run(
    'cache-app',
    async () => {
      await session.defaultSession.clearCache()
      await session.defaultSession.clearCodeCaches({})
    },
    'Bộ đệm của app'
  )
  await run(
    'cache-chat',
    async () => {
      for (const p of CHAT_PARTITIONS) await session.fromPartition(p).clearCache()
    },
    'Bộ đệm trang chat'
  )
  await run(
    'chat-login',
    async () => {
      for (const p of CHAT_PARTITIONS) {
        const s = session.fromPartition(p)
        await s.clearStorageData()
        await s.clearCache()
      }
      reloadChats()
    },
    'Dữ liệu đăng nhập'
  )
  await run(
    'temp',
    async () => {
      for (const f of await tmpFiles(await tempDirs())) await rm(f, { force: true })
    },
    'Tệp tạm'
  )
  await run(
    'orphan-images',
    async () => {
      for (const f of await orphanImages()) await rm(f, { force: true })
    },
    'Ảnh thừa'
  )
  await run(
    'code-undo',
    async () => {
      for (const p of await codeStore().list()) await codeStore().clearUndo(p.id)
    },
    'Lịch sử Hoàn tác'
  )
  await run(
    'loose-images',
    async () => {
      const { ids: loose } = await looseImages()
      if (loose.length) await (await services()).library.remove(loose)
    },
    'Ảnh chưa thuộc dự án'
  )
  return { ok: true, freed, errors }
}

export function registerStorageIpc(isTrusted: (event: IpcMainInvokeEvent) => boolean, getWindow: () => BrowserWindow | null, reloadChats: () => void): void {
  const denied = { ok: false as const, error: 'Không được phép' }
  // Thư mục anh vừa chọn trong hộp thoại; giao diện chỉ xác nhận được đúng thư mục này.
  const picked = new Map<FolderKind, string>()
  let busy = false

  const handle = <R>(channel: string, deniedValue: R, fn: (...args: unknown[]) => Promise<R>): void => {
    ipcMain.handle(channel, async (event, ...args) => {
      if (!isTrusted(event)) return deniedValue
      try {
        return await fn(...args)
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Có lỗi với thư mục lưu'
        console.error(`[${channel}]`, msg)
        return (typeof deniedValue === 'object' && deniedValue !== null && 'ok' in deniedValue ? { ok: false, error: msg } : deniedValue) as R
      }
    })
  }

  handle<FolderInfo[]>('storage:folders', [], async () => {
    const out: FolderInfo[] = []
    for (const k of FOLDER_KINDS) {
      const path = k.id === 'library' ? (await services()).library.root : folderOf(k.id)
      out.push({ kind: k.id, path, isDefault: isDefaultFolder(k.id), bytes: k.id === 'exports' ? 0 : await dirSize(path) })
    }
    return out
  })

  handle<FolderPick>('storage:pick', denied, async (kind) => {
    if (!isFolderKind(kind)) return denied
    const win = getWindow()
    const current = folderOf(kind)
    const opts = { title: 'Chọn thư mục lưu', defaultPath: current, properties: ['openDirectory', 'createDirectory'] as ('openDirectory' | 'createDirectory')[] }
    const r = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts)
    const chosen = r.filePaths[0]
    if (r.canceled || !chosen) return { ok: false, canceled: true }
    const target = resolveTarget(chosen, kind, await isEmptyDir(chosen), await hasOurData(kind, chosen), join)
    const same = isInside(target, current) && isInside(current, target)
    if (!same && kind !== 'exports' && (isInside(target, current) || isInside(current, target))) {
      return { ok: false, error: 'Thư mục mới không được nằm trong thư mục cũ hoặc ngược lại. Anh chọn thư mục khác.' }
    }
    if (isInside(target, app.getPath('userData')) && kind !== 'library') return { ok: false, error: 'Không dùng thư mục dữ liệu riêng của app cho mục này.' }
    if (!(await writable(target))) return { ok: false, error: 'App không ghi được vào thư mục này. Anh chọn thư mục khác.' }
    const data = kind !== 'exports' && (await hasOurData(kind, target))
    picked.set(kind, target)
    const note =
      target !== chosen ? `Thư mục anh chọn đang có file khác, nên app dùng thư mục con "${basename(target)}" trong đó.` : data ? 'Thư mục này đã có dữ liệu của app.' : ''
    return { ok: true, kind, path: target, hasData: data, same, note }
  })

  handle<{ ok: true; moved: string } | { ok: false; error: string }>('storage:apply', denied, async (kind, mode) => {
    if (!isFolderKind(kind) || (mode !== 'move' && mode !== 'switch')) return denied
    const target = picked.get(kind)
    if (!target) return { ok: false, error: 'Anh chọn lại thư mục.' }
    if (busy) return { ok: false, error: 'Đang chuyển dữ liệu, chờ chút.' }
    busy = true
    try {
      picked.delete(kind)
      const from = kind === 'library' ? (await services()).library.root : folderOf(kind)
      let moved = ''
      if (kind === 'library') {
        if ((mode as MoveMode) === 'move' && !(await hasOurData('library', target))) {
          await (await services()).library.idle()
          await moveLibrary(from, target)
          moved = 'Đã chuyển Thư viện sang thư mục mới.'
        }
        await setFolder('library', target)
        await switchLibrary(target)
      } else if (kind === 'code') {
        if ((mode as MoveMode) === 'move') {
          await codeStore().idle()
          const n = await moveCode(from, target)
          moved = `Đã chuyển ${n} dự án code.`
        }
        await setFolder('code', target)
      } else await setFolder('exports', target)
      return { ok: true, moved }
    } finally {
      busy = false
    }
  })

  handle<boolean>('storage:open', false, async (kind) => {
    if (!isFolderKind(kind)) return false
    const path = kind === 'library' ? (await services()).library.root : folderOf(kind)
    await mkdir(path, { recursive: true })
    return (await shell.openPath(path)) === ''
  })

  handle<StorageReport | null>('storage:scan', null, async () => scan())

  handle<CleanResult>('storage:clean', denied, async (ids) => {
    const valid: CleanGroupId[] = ['cache-app', 'cache-chat', 'chat-login', 'temp', 'orphan-images', 'code-undo', 'loose-images']
    if (!Array.isArray(ids) || !ids.every((x) => valid.includes(x as CleanGroupId))) return denied
    return clean(ids as CleanGroupId[], reloadChats)
  })
}

/** Thư mục hộp thoại Lưu mở sẵn. */
export function exportsDir(): string {
  return folderOf('exports')
}
