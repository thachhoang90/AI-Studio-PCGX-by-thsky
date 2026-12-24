import { embedFonts } from '../../../shared/codeDraw'
import type { FontEntry } from '../../../shared/fonts'

// Vẽ bằng mã (bản 1.2.3): nhúng font đã tải lên vào SVG và vẽ SVG thành ảnh PNG ngay trong app.

function bytesToBase64(bytes: Uint8Array): string {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

const fontCache = new Map<string, string>()

/** Nhúng các font đã tải lên mà bản vẽ có dùng (tên font xuất hiện trong mã). */
export async function withUploadedFonts(svg: string, fonts: readonly FontEntry[]): Promise<string> {
  const lower = svg.toLowerCase()
  const used = fonts.filter((f) => lower.includes(f.family.toLowerCase()))
  const list: { family: string; format: FontEntry['format']; base64: string }[] = []
  for (const f of used) {
    let b64 = fontCache.get(f.id)
    if (!b64) {
      const bytes = await window.api?.fonts.data(f.id)
      if (!bytes) continue
      b64 = bytesToBase64(bytes)
      fontCache.set(f.id, b64)
    }
    list.push({ family: f.family, format: f.format, base64: b64 })
  }
  return embedFonts(svg, list)
}

export function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;base64,${bytesToBase64(new TextEncoder().encode(svg))}`
}

/** Vẽ SVG (đã nhúng font) thành PNG đúng kích thước bản vẽ, nhân scale để ảnh nét hơn. */
export async function svgToPng(svg: string, w: number, h: number, scale = 1): Promise<Uint8Array> {
  const img = new Image()
  img.src = svgDataUrl(svg)
  await img.decode()
  // Chờ một nhịp để font nhúng trong SVG kịp nạp trước khi vẽ.
  await new Promise((r) => setTimeout(r, 250))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w * scale)
  canvas.height = Math.round(h * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Máy không vẽ được ảnh.')
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'))
  if (!blob) throw new Error('Không xuất được ảnh PNG.')
  return new Uint8Array(await blob.arrayBuffer())
}
