import { FontLibrary, cleanFontPatch, isFontId, type FontBackend } from '../../../shared/fonts'
import type { AppApi } from '../../../preload/api'
import { idbDel, idbGet, idbSet } from './idb'

// Font chữ quy định cho bản web: lưu trong IndexedDB của trình duyệt này.

const backend: FontBackend = {
  readIndex: async () => (await idbGet('fonts:index')) ?? [],
  writeIndex: (entries) => idbSet('fonts:index', entries),
  readFile: async (id) => {
    const v = await idbGet<Uint8Array | ArrayBuffer>(`font:${id}`)
    return v instanceof Uint8Array ? v : v instanceof ArrayBuffer ? new Uint8Array(v) : null
  },
  writeFile: (id, _format, bytes) => idbSet(`font:${id}`, bytes),
  deleteFile: (id) => idbDel(`font:${id}`)
}

const lib = new FontLibrary(backend)

export const webFontsApi: AppApi['fonts'] = {
  list: () => lib.list(),
  add: (fileName, bytes) => lib.add(fileName, bytes),
  update: async (id, patch) => {
    const p = cleanFontPatch(patch)
    return isFontId(id) && p ? lib.update(id, p) : { ok: false, error: 'Thông tin font không hợp lệ.' }
  },
  remove: (id) => lib.remove(id),
  data: (id) => lib.data(id)
}
