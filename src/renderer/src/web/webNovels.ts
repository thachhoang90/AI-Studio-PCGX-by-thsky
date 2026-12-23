import { NOVELS_MAX, isNovelId, novelMeta, parseNovel } from '../../../shared/novel'
import type { AppApi } from '../../../preload/api'
import { idbDel, idbGet, idbKeys, idbSet } from './idb'

// Viết tiểu thuyết cho bản web: mỗi truyện một mục trong IndexedDB của trình duyệt này.

export const webNovelsApi: AppApi['novels'] = {
  list: async () => {
    const out = []
    for (const k of await idbKeys('novel:')) {
      const n = parseNovel(await idbGet(k))
      if (n) out.push(novelMeta(n))
    }
    return out.sort((a, b) => b.updatedAt - a.updatedAt)
  },
  load: async (id) => (isNovelId(id) ? parseNovel(await idbGet(`novel:${id}`)) : null),
  save: async (data) => {
    const n = parseNovel(data)
    if (!n) return { ok: false, error: 'Dữ liệu truyện không hợp lệ.' }
    const keys = await idbKeys('novel:')
    if (!keys.includes(`novel:${n.id}`) && keys.length >= NOVELS_MAX) return { ok: false, error: `Đã có ${NOVELS_MAX} truyện, anh xóa bớt truyện cũ.` }
    try {
      await idbSet(`novel:${n.id}`, n)
      return { ok: true }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Trình duyệt không lưu được truyện.' }
    }
  },
  remove: async (id) => {
    if (!isNovelId(id)) return { ok: false, error: 'Mã truyện không hợp lệ.' }
    await idbDel(`novel:${id}`)
    return { ok: true }
  }
}
