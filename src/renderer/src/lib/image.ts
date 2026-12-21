import type { AskImage } from '../../../shared/ai'

/** Thu nhỏ ảnh anh chọn (cạnh dài tối đa 1280 điểm ảnh) và đổi sang JPEG base64 để gửi kèm câu hỏi. */
export async function imageToAsk(file: Blob, maxSide = 1280): Promise<{ image: AskImage; preview: string }> {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('Chỉ nhận ảnh JPG, PNG hoặc WebP.')
  if (file.size > 25_000_000) throw new Error('Ảnh quá lớn (trên 25 MB).')
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Không đọc được ảnh.')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const dataUrl = canvas.toDataURL('image/jpeg', 0.85)
  return { image: { mediaType: 'image/jpeg', data: dataUrl.slice(dataUrl.indexOf(',') + 1) }, preview: dataUrl }
}

/** Đổi ảnh dạng data URL sang Blob (không dùng fetch vì giao diện chặn tải từ nguồn ngoài). */
export function dataUrlToBlob(url: string): Blob {
  const comma = url.indexOf(',')
  const mime = /^data:([^;,]+)/.exec(url)?.[1] ?? 'image/png'
  const bin = atob(url.slice(comma + 1))
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type: mime })
}
