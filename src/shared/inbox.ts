// Hộp nhận: nội dung anh chép từ khung chat đăng nhập rồi bấm Dán vào Hộp nhận.
// Giai đoạn sau, các tab và Thư viện lấy nội dung từ đây.

export type PasteKind = 'code' | 'json' | 'prompt' | 'van_ban'

export interface PasteInfo {
  kind: PasteKind
  label: string
  summary: string
}

export const MAX_PASTE_LENGTH = 200_000

function shorten(text: string, max = 90): string {
  const oneLine = text.replace(/\s+/g, ' ').trim()
  return oneLine.length > max ? `${oneLine.slice(0, max - 1)}…` : oneLine
}

function looksLikeJson(text: string): boolean {
  const t = text.trim()
  if (!((t.startsWith('{') && t.endsWith('}')) || (t.startsWith('[') && t.endsWith(']')))) return false
  try {
    JSON.parse(t)
    return true
  } catch {
    return false
  }
}

/** Nhận ra loại nội dung để ghi nhãn trong Hộp nhận. */
export function classifyPaste(text: string): PasteInfo {
  const t = text.trim()
  if (looksLikeJson(t)) return { kind: 'json', label: 'Dữ liệu JSON', summary: shorten(t) }
  if (/```|<!doctype html|<html[\s>]|<script[\s>]|^\s*(function|const|import|def|class)\s/im.test(t)) {
    return { kind: 'code', label: 'Mã nguồn', summary: shorten(t.replace(/```[a-z]*/gi, '')) }
  }
  // Prompt ảnh tiếng Anh: phần lớn chữ không dấu, có các từ hay gặp trong prompt ảnh.
  const ascii = t.replace(/[^\x20-\x7e]/g, '').length / Math.max(1, t.length)
  if (ascii > 0.97 && /\b(photo|illustration|lighting|style|render|shot|composition|aspect ratio|--ar)\b/i.test(t)) {
    return { kind: 'prompt', label: 'Prompt ảnh', summary: shorten(t) }
  }
  return { kind: 'van_ban', label: 'Văn bản', summary: shorten(t) }
}
