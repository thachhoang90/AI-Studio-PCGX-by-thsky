// Tạo ảnh bằng API Gemini (giai đoạn 3). Chỉ dựng yêu cầu và đọc kết quả, không gửi gì.

import type { AskImage, HttpRequest } from './ai'

/** Model tạo ảnh của Gemini cho anh chọn; model đầu là mặc định. Tên lấy theo AI Cartoon maker [CẦN KIỂM CHỨNG khi Google đổi tên]. */
export const GEMINI_IMAGE_MODELS: readonly string[] = ['gemini-3.1-flash-image', 'gemini-3-pro-image', 'gemini-2.5-flash-image']

export const IMAGE_ASPECTS = ['16:9', '9:16', '1:1', '4:5', '3:4', '4:3'] as const
export type ImageAspect = (typeof IMAGE_ASPECTS)[number]

export const IMAGE_PROMPT_MAX = 6000
export const IMAGE_COUNT_MAX = 4
export const REF_IMAGES_MAX = 3
/** Ảnh trả về tối đa khoảng 20 MB (dạng base64). */
export const IMAGE_RESULT_B64_MAX = 28_000_000

export function isImageAspect(v: unknown): v is ImageAspect {
  return typeof v === 'string' && (IMAGE_ASPECTS as readonly string[]).includes(v)
}

export function isGeminiImageModel(v: unknown): v is string {
  return typeof v === 'string' && /^gemini-[a-z0-9.-]*image[a-z0-9.-]*$/.test(v) && v.length <= 80
}

/** withAspect: tắt ô khổ ảnh khi model không nhận ô này. */
export function buildGeminiImageRequest(
  baseUrl: string,
  key: string,
  model: string,
  prompt: string,
  aspect: ImageAspect,
  refs: readonly AskImage[] = [],
  withAspect = true
): HttpRequest {
  return {
    url: `${baseUrl}/models/${encodeURIComponent(model)}:generateContent`,
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [...refs.map((im) => ({ inline_data: { mime_type: im.mediaType, data: im.data } })), { text: prompt }]
        }
      ],
      generationConfig: {
        responseModalities: ['TEXT', 'IMAGE'],
        ...(withAspect ? { imageConfig: { aspectRatio: aspect } } : {})
      }
    })
  }
}

function asObject(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

const B64 = /^[A-Za-z0-9+/]+={0,2}$/

export type ImageParse = { ok: true; b64: string; mediaType: 'image/png' | 'image/jpeg' | 'image/webp'; note: string } | { ok: false; error: string }

export function parseGeminiImage(data: unknown): ImageParse {
  const root = asObject(data)
  if (!root) return { ok: false, error: 'Gemini trả về dữ liệu không đọc được.' }
  const blocked = asObject(root['promptFeedback'])?.['blockReason']
  if (typeof blocked === 'string') return { ok: false, error: `Gemini chặn câu lệnh (${blocked}). Anh viết lại mô tả.` }
  const cand = asObject(asArray(root['candidates'])[0])
  const parts = asArray(asObject(cand?.['content'])?.['parts']).map((p) => asObject(p))
  const note = parts
    .filter((p) => typeof p?.['text'] === 'string' && p['thought'] !== true)
    .map((p) => p!['text'] as string)
    .join(' ')
    .trim()
    .slice(0, 500)
  // Lấy ảnh cuối cùng không phải ảnh nháp lúc suy nghĩ.
  for (let i = parts.length - 1; i >= 0; i--) {
    const part = parts[i]
    if (!part || part['thought'] === true) continue
    const inline = asObject(part['inlineData'] ?? part['inline_data'])
    const raw = inline?.['data']
    if (typeof raw !== 'string') continue
    const b64 = raw.replace(/\s+/g, '')
    if (!b64 || b64.length > IMAGE_RESULT_B64_MAX || !B64.test(b64)) continue
    const mime = inline?.['mimeType'] ?? inline?.['mime_type']
    const mediaType = mime === 'image/jpeg' || mime === 'image/webp' ? mime : 'image/png'
    return { ok: true, b64, mediaType, note }
  }
  const reason = typeof cand?.['finishReason'] === 'string' ? ` (${cand['finishReason']})` : ''
  return { ok: false, error: `Gemini không trả về ảnh${reason}.${note ? ` Gemini ghi: ${note}` : ''} Anh thử viết lại mô tả hoặc chọn model khác.` }
}

/** Lỗi do model không nhận ô khổ ảnh: gửi lại không kèm ô đó. */
export function isAspectRejection(error: string): boolean {
  return /Unknown name|Invalid JSON payload|imageConfig|aspect/i.test(error)
}
