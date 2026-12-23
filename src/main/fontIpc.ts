import { app, ipcMain, type IpcMainInvokeEvent } from 'electron'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { FONT_MAX_BYTES, FontLibrary, cleanFontPatch, isFontId, type FontBackend } from '../shared/fonts'
import { writeJsonAtomic } from './jsonFile'

// Font chữ quy định cho tab Thiết kế (bản 1.2.2): lưu trong thư mục dữ liệu của app (userData/fonts).

function dir(): string {
  return join(app.getPath('userData'), 'fonts')
}

const backend: FontBackend = {
  readIndex: async () => {
    try {
      return JSON.parse(await readFile(join(dir(), 'danh-sach.json'), 'utf8'))
    } catch {
      return []
    }
  },
  writeIndex: (entries) => writeJsonAtomic(join(dir(), 'danh-sach.json'), entries),
  readFile: async (id, format) => {
    if (!isFontId(id)) return null
    try {
      return new Uint8Array(await readFile(join(dir(), `${id}.${format}`)))
    } catch {
      return null
    }
  },
  writeFile: async (id, format, bytes) => {
    if (!isFontId(id)) throw new Error('Mã font không hợp lệ')
    await mkdir(dir(), { recursive: true })
    await writeFile(join(dir(), `${id}.${format}`), bytes)
  },
  deleteFile: async (id, format) => {
    if (isFontId(id)) await rm(join(dir(), `${id}.${format}`), { force: true })
  }
}

const fonts = new FontLibrary(backend)

export function registerFontIpc(isTrusted: (event: IpcMainInvokeEvent) => boolean): void {
  const denied = { ok: false as const, error: 'Không được phép' }
  ipcMain.handle('fonts:list', async (event) => (isTrusted(event) ? fonts.list() : []))
  ipcMain.handle('fonts:add', async (event, fileName: unknown, bytes: unknown) => {
    if (!isTrusted(event)) return denied
    if (typeof fileName !== 'string' || !(bytes instanceof Uint8Array)) return { ok: false, error: 'File font không hợp lệ.' }
    if (bytes.length > FONT_MAX_BYTES) return { ok: false, error: `File ${fileName.slice(0, 80)} lớn quá 15 MB.` }
    try {
      return await fonts.add(fileName, bytes)
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Không lưu được font.' }
    }
  })
  ipcMain.handle('fonts:update', async (event, id: unknown, patch: unknown) => {
    if (!isTrusted(event)) return denied
    const p = cleanFontPatch(patch)
    if (!isFontId(id) || !p) return { ok: false, error: 'Thông tin font không hợp lệ.' }
    return fonts.update(id, p)
  })
  ipcMain.handle('fonts:remove', async (event, id: unknown) => {
    if (!isTrusted(event)) return denied
    if (!isFontId(id)) return { ok: false, error: 'Mã font không hợp lệ.' }
    return fonts.remove(id)
  })
  ipcMain.handle('fonts:data', async (event, id: unknown) => (isTrusted(event) && isFontId(id) ? fonts.data(id) : null))
}
