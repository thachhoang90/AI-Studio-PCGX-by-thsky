import { ipcMain, type IpcMainInvokeEvent } from 'electron'
import { readdir, readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { NOVELS_MAX, isNovelId, novelMeta, parseNovel, type NovelMeta } from '../shared/novel'
import { writeJsonAtomic } from './jsonFile'
import { folderOf } from './storagePaths'

// Viết tiểu thuyết (bản 1.2.2): mỗi truyện một file JSON trong thư mục Thư viện/tieu-thuyet.

const NOVEL_FILE_MAX = 30 * 1024 * 1024

function dir(): string {
  return join(folderOf('library'), 'tieu-thuyet')
}

async function load(id: string): Promise<ReturnType<typeof parseNovel>> {
  if (!isNovelId(id)) return null
  try {
    return parseNovel(JSON.parse(await readFile(join(dir(), `${id}.json`), 'utf8')))
  } catch {
    return null
  }
}

async function ids(): Promise<string[]> {
  try {
    return (await readdir(dir()))
      .filter((f) => f.endsWith('.json'))
      .map((f) => f.slice(0, -5))
      .filter(isNovelId)
  } catch {
    return []
  }
}

export function registerNovelIpc(isTrusted: (event: IpcMainInvokeEvent) => boolean): void {
  const denied = { ok: false as const, error: 'Không được phép' }
  ipcMain.handle('novels:list', async (event): Promise<NovelMeta[]> => {
    if (!isTrusted(event)) return []
    const out: NovelMeta[] = []
    for (const id of await ids()) {
      const n = await load(id)
      if (n) out.push(novelMeta(n))
    }
    return out.sort((a, b) => b.updatedAt - a.updatedAt)
  })
  ipcMain.handle('novels:load', async (event, id: unknown) => (isTrusted(event) && typeof id === 'string' ? load(id) : null))
  ipcMain.handle('novels:save', async (event, data: unknown) => {
    if (!isTrusted(event)) return denied
    const n = parseNovel(data)
    if (!n) return { ok: false, error: 'Dữ liệu truyện không hợp lệ.' }
    const existing = await ids()
    if (!existing.includes(n.id) && existing.length >= NOVELS_MAX) return { ok: false, error: `Đã có ${NOVELS_MAX} truyện, anh xóa bớt truyện cũ.` }
    if (JSON.stringify(n).length > NOVEL_FILE_MAX) return { ok: false, error: 'Truyện quá lớn để lưu một file.' }
    try {
      await writeJsonAtomic(join(dir(), `${n.id}.json`), n)
      return { ok: true }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? `Không lưu được truyện: ${err.message}` : 'Không lưu được truyện.' }
    }
  })
  ipcMain.handle('novels:remove', async (event, id: unknown) => {
    if (!isTrusted(event)) return denied
    if (!isNovelId(id)) return { ok: false, error: 'Mã truyện không hợp lệ.' }
    await rm(join(dir(), `${id}.json`), { force: true })
    return { ok: true }
  })
}
