import { ipcMain, shell, type IpcMainInvokeEvent } from 'electron'
import { join } from 'node:path'
import { cleanTurns, isProjectId, type CodeChange } from '../shared/codeProject'
import { CodeStore } from './codeStore'
import { folderOf } from './storagePaths'

// Trợ lý code: các lệnh đọc, ghi file trong thư mục dự án (giai đoạn 4). Không có lệnh chạy chương trình.

let store: CodeStore | null = null
/** Nơi lưu dự án code theo thư mục anh chọn trong Cài đặt. */
export function codeStore(): CodeStore {
  const root = folderOf('code')
  if (!store || store.root !== root) store = new CodeStore(root)
  return store
}

function cleanChanges(v: unknown): CodeChange[] | null {
  if (!Array.isArray(v) || v.length === 0 || v.length > 80) return null
  const out: CodeChange[] = []
  for (const c of v) {
    const o = c !== null && typeof c === 'object' ? (c as Record<string, unknown>) : null
    if (!o || typeof o['path'] !== 'string' || !(o['content'] === null || typeof o['content'] === 'string')) return null
    out.push({ path: o['path'], content: o['content'] as string | null })
  }
  return out
}

export function registerCodeIpc(isTrusted: (event: IpcMainInvokeEvent) => boolean): void {
  const denied = { ok: false as const, error: 'Không được phép' }
  const handle = <R>(channel: string, deniedValue: R, fn: (...args: unknown[]) => Promise<R>): void => {
    ipcMain.handle(channel, async (event, ...args) => {
      if (!isTrusted(event)) return deniedValue
      try {
        return await fn(...args)
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Có lỗi với dự án code'
        console.error(`[${channel}]`, msg)
        return (typeof deniedValue === 'object' && deniedValue !== null && 'ok' in deniedValue ? { ok: false, error: msg } : deniedValue) as R
      }
    })
  }

  handle('code:root', '', async () => codeStore().root)
  handle('code:list', [], async () => codeStore().list())
  handle('code:create', denied, async (name) => (typeof name === 'string' ? codeStore().create(name) : denied))
  handle('code:remove', denied, async (id) => (isProjectId(id) ? codeStore().remove(id) : denied))
  handle('code:files', [], async (id) => (isProjectId(id) ? codeStore().files(id) : []))
  handle('code:readAll', [], async (id) => (isProjectId(id) ? codeStore().readAll(id) : []))
  handle('code:apply', denied, async (id, changes, note) => {
    const c = cleanChanges(changes)
    if (!isProjectId(id) || !c) return { ok: false, error: 'Thay đổi không hợp lệ.' }
    return codeStore().apply(id, c, typeof note === 'string' ? note : '')
  })
  handle('code:undo', denied, async (id) => (isProjectId(id) ? codeStore().undo(id) : denied))
  handle('code:undoCount', 0, async (id) => (isProjectId(id) ? codeStore().undoCount(id) : 0))
  handle('code:loadChat', [], async (id) => (isProjectId(id) ? codeStore().loadChat(id) : []))
  handle('code:saveChat', denied, async (id, turns) => (isProjectId(id) ? codeStore().saveChat(id, cleanTurns(turns)) : denied))
  handle('code:reveal', false, async (id) => {
    if (!isProjectId(id)) return false
    const err = await shell.openPath(join(codeStore().root, id))
    return err === ''
  })
}
