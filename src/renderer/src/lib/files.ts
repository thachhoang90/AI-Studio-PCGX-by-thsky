import type { SaveFileKind } from '../../../preload/api'
import { isDesktop } from '../platform'

const MIME: Record<SaveFileKind, string> = {
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  md: 'text/markdown;charset=utf-8',
  txt: 'text/plain;charset=utf-8',
  zip: 'application/zip',
  png: 'image/png',
  svg: 'image/svg+xml'
}

/** Tên file an toàn từ tên kịch bản. */
export function safeFileName(name: string): string {
  return name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'kich-ban'
}

/** Lưu file: app Windows hỏi nơi lưu; bản web tải về thư mục Downloads. */
export async function saveFile(name: string, kind: SaveFileKind, bytes: Uint8Array): Promise<{ ok: boolean; message: string }> {
  const base = safeFileName(name)
  if (isDesktop() && window.api) {
    const r = await window.api.files.saveAs(base, kind, bytes)
    if (r.ok) return { ok: true, message: `Đã lưu ${r.path}` }
    return { ok: false, message: r.canceled ? '' : (r.error ?? 'Chưa lưu được file.') }
  }
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: MIME[kind] }))
  const a = document.createElement('a')
  a.href = url
  a.download = `${base}.${kind}`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return { ok: true, message: 'Đã tải file về.' }
}
