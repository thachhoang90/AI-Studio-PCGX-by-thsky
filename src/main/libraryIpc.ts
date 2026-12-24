import { cleanDrawSave } from '../shared/codeDraw'
import { app, BrowserWindow, clipboard, ClipboardItem, dialog, ipcMain, nativeImage, shell, type IpcMainInvokeEvent } from 'electron'
import { copyFile, readFile, stat } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { cleanAskRequest } from '../shared/ai'
import { cleanPrice, type LedgerEntry, type PriceTable } from '../shared/cost'
import { IMAGE_PROMPT_MAX, REF_IMAGES_MAX, isGeminiImageModel, isImageAspect } from '../shared/imageGen'
import { isLibraryKind, type LibraryItem, type LibraryState, type Project } from '../shared/library'
import { services } from './services'
import { folderOf } from './storagePaths'

// Thư viện, dự án, tạo ảnh và sổ chi phí (giai đoạn 3).

export type Ack = { ok: true } | { ok: false; error: string }
export type GenerateResult = { ok: true; items: LibraryItem[]; errors: string[] } | { ok: false; error: string }

const ID = /^[a-z0-9-]{3,60}$/
const isId = (v: unknown): v is string => typeof v === 'string' && ID.test(v)
const isIdList = (v: unknown): v is string[] => Array.isArray(v) && v.length <= 5000 && v.every(isId)

const MIME: Record<string, string> = { '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' }

export function registerLibraryIpc(isTrusted: (event: IpcMainInvokeEvent) => boolean, getWindow: () => BrowserWindow | null): void {
  const handle = <R>(channel: string, deniedValue: R, fn: (...args: unknown[]) => Promise<R>): void => {
    ipcMain.handle(channel, async (event, ...args) => {
      if (!isTrusted(event)) return deniedValue
      try {
        return await fn(...args)
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Có lỗi khi lưu Thư viện'
        console.error(`[${channel}]`, msg)
        return (typeof deniedValue === 'object' && deniedValue !== null && 'ok' in deniedValue ? { ok: false, error: msg } : deniedValue) as R
      }
    })
  }
  const denied: Ack = { ok: false, error: 'Không được phép' }
  const okAck: Ack = { ok: true }

  handle<LibraryState | null>('library:state', null, async () => (await services()).library.snapshot())

  handle<{ ok: true; item: LibraryItem } | { ok: false; error: string }>('library:upsertText', denied, async (input) => {
    const o = input !== null && typeof input === 'object' ? (input as Record<string, unknown>) : {}
    if (!isLibraryKind(o['kind']) || o['kind'] === 'image') return { ok: false, error: 'Loại không hợp lệ.' }
    if (typeof o['text'] !== 'string' || !o['text'].trim()) return { ok: false, error: 'Nội dung trống.' }
    if (o['sourceId'] !== undefined && !isId(o['sourceId'])) return { ok: false, error: 'Mã nguồn không hợp lệ.' }
    const item = await (
      await services()
    ).library.upsertText({
      kind: o['kind'],
      title: typeof o['title'] === 'string' ? o['title'] : '',
      text: o['text'],
      model: typeof o['model'] === 'string' ? o['model'].slice(0, 120) : '',
      ...(typeof o['sourceId'] === 'string' ? { sourceId: o['sourceId'] } : {})
    })
    return { ok: true, item }
  })

  handle<Ack>('library:remove', denied, async (ids) => {
    if (!isIdList(ids)) return denied
    await (await services()).library.remove(ids)
    return okAck
  })

  handle<Ack>('library:setProject', denied, async (ids, project) => {
    if (!isIdList(ids) || !(project === '' || isId(project))) return denied
    await (await services()).library.setItemProject(ids, project)
    return okAck
  })

  handle<Ack>('library:rename', denied, async (id, title) => {
    if (!isId(id) || typeof title !== 'string') return denied
    await (await services()).library.rename(id, title)
    return okAck
  })

  handle<{ ok: true; project: Project } | { ok: false; error: string }>('project:create', denied, async (name) => {
    if (typeof name !== 'string') return denied
    return { ok: true, project: await (await services()).library.createProject(name) }
  })

  handle<Ack>('project:rename', denied, async (id, name) => {
    if (!isId(id) || typeof name !== 'string') return denied
    await (await services()).library.renameProject(id, name)
    return okAck
  })

  handle<Ack>('project:remove', denied, async (id) => {
    if (!isId(id)) return denied
    await (await services()).library.removeProject(id)
    return okAck
  })

  handle<Ack>('project:setActive', denied, async (id) => {
    if (!(id === '' || isId(id))) return denied
    await (await services()).library.setActiveProject(id)
    return okAck
  })

  // Ảnh nhỏ cho lưới Thư viện, để không phải nạp cả ảnh gốc.
  const thumbs = new Map<string, string>()
  handle<string | null>('library:thumb', null, async (id) => {
    if (!isId(id)) return null
    const cached = thumbs.get(id)
    if (cached) return cached
    const path = (await services()).library.imagePath(id)
    if (!path) return null
    const img = nativeImage.createFromPath(path)
    if (img.isEmpty()) return null
    const size = img.getSize()
    const small = size.width > 480 ? img.resize({ width: 480, quality: 'good' }) : img
    const url = `data:image/jpeg;base64,${small.toJPEG(82).toString('base64')}`
    if (thumbs.size > 400) thumbs.clear()
    thumbs.set(id, url)
    return url
  })

  handle<string | null>('library:image', null, async (id) => {
    if (!isId(id)) return null
    const path = (await services()).library.imagePath(id)
    if (!path) return null
    if ((await stat(path)).size > 30_000_000) return null
    return `data:${MIME[extname(path)] ?? 'image/png'};base64,${(await readFile(path)).toString('base64')}`
  })

  handle<Ack>('library:saveImageAs', denied, async (id) => {
    const win = getWindow()
    if (!isId(id) || !win) return denied
    const { library } = await services()
    const path = library.imagePath(id)
    const item = library.item(id)
    if (!path || !item) return { ok: false, error: 'Không thấy ảnh.' }
    const ext = extname(path)
    const base =
      item.title
        .replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ')
        .trim()
        .slice(0, 60) || 'anh'
    const r = await dialog.showSaveDialog(win, {
      title: 'Lưu ảnh',
      defaultPath: join(folderOf('exports'), `${base}${ext}`),
      filters: [{ name: 'Ảnh', extensions: [ext.slice(1)] }]
    })
    if (r.canceled || !r.filePath) return { ok: false, error: '' }
    await copyFile(path, r.filePath.toLowerCase().endsWith(ext) ? r.filePath : `${r.filePath}${ext}`)
    return okAck
  })

  handle<boolean>('library:copyImage', false, async (id) => {
    if (!isId(id)) return false
    const path = (await services()).library.imagePath(id)
    if (!path) return false
    const img = nativeImage.createFromPath(path)
    if (img.isEmpty()) return false
    await clipboard.write([new ClipboardItem({ 'image/png': new Blob([img.toPNG()], { type: 'image/png' }) })])
    return true
  })

  handle<boolean>('library:reveal', false, async (id) => {
    if (!isId(id)) return false
    const path = (await services()).library.imagePath(id)
    if (!path) return false
    shell.showItemInFolder(path)
    return true
  })

  // Vẽ bằng mã (bản 1.2.3): ảnh PNG app vẽ từ SVG, lưu vào Thư viện như ảnh tạo bằng AI.
  handle<{ ok: true; item: LibraryItem } | { ok: false; error: string }>('library:saveImage', denied, async (input) => {
    const c = cleanDrawSave(input)
    if (!c) return { ok: false, error: 'Ảnh không hợp lệ.' }
    return { ok: true, item: await (await services()).library.addImage(c.png, 'image/png', c.text, c.model, c.aspect) }
  })

  handle<GenerateResult>('image:generate', denied, async (input) => {
    const o = input !== null && typeof input === 'object' ? (input as Record<string, unknown>) : {}
    const prompt = typeof o['prompt'] === 'string' ? o['prompt'].trim() : ''
    if (!prompt || prompt.length > IMAGE_PROMPT_MAX) return { ok: false, error: 'Prompt trống hoặc quá dài.' }
    if (!isGeminiImageModel(o['model'])) return { ok: false, error: 'Model tạo ảnh không hợp lệ.' }
    if (!isImageAspect(o['aspect'])) return { ok: false, error: 'Khổ ảnh không hợp lệ.' }
    const count = typeof o['count'] === 'number' ? o['count'] : 1
    const refsRaw = Array.isArray(o['refs']) ? o['refs'] : []
    if (refsRaw.length > REF_IMAGES_MAX) return { ok: false, error: `Tối đa ${REF_IMAGES_MAX} ảnh tham chiếu.` }
    let refs: NonNullable<ReturnType<typeof cleanRefs>> = []
    if (refsRaw.length) {
      const c = cleanRefs(refsRaw)
      if (!c) return { ok: false, error: 'Ảnh tham chiếu hỏng hoặc quá lớn.' }
      refs = c
    }
    const { client, library } = await services()
    const results = await client.generateImages(o['model'], prompt, o['aspect'], count, refs)
    const items: LibraryItem[] = []
    const errors: string[] = []
    for (const r of results) {
      if (r.ok) items.push(await library.addImage(r.bytes, r.mediaType, prompt, o['model'] as string, o['aspect'] as string))
      else errors.push(r.error)
    }
    if (items.length === 0) return { ok: false, error: errors[0] ?? 'Không tạo được ảnh.' }
    return { ok: true, items, errors: [...new Set(errors)] }
  })

  handle<{ entries: LedgerEntry[]; prices: PriceTable } | null>('cost:data', null, async () => (await services()).ledger.data())

  handle<Ack>('cost:setPrice', denied, async (conn, model, price) => {
    if (typeof conn !== 'string' || !/^[a-z0-9-]{1,60}$/.test(conn) || typeof model !== 'string' || !/^[A-Za-z0-9._:/@-]{1,120}$/.test(model)) {
      return denied
    }
    const p = price === null ? null : cleanPrice({ ...(price as object), source: 'manual' })
    if (price !== null && !p) return { ok: false, error: 'Giá không hợp lệ.' }
    await (await services()).ledger.setPrice(conn, model, p)
    return okAck
  })

  handle<Ack>('cost:clear', denied, async () => {
    await (await services()).ledger.clear()
    return okAck
  })
}

function cleanRefs(refs: unknown[]): { mediaType: 'image/jpeg' | 'image/png' | 'image/webp'; data: string }[] | null {
  const r = cleanAskRequest({ messages: [{ role: 'user', text: 'x', images: refs }] })
  if (typeof r === 'string') return null
  return r.messages?.[0]?.images ?? []
}
