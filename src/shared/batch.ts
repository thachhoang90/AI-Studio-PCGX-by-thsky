// Tạo ảnh hàng loạt từ kịch bản (bản 1.2.8): tách kịch bản thành cảnh, viết prompt ảnh cho từng cảnh,
// ước tính số ảnh và chi phí trước khi chạy. Phần gọi AI và tạo ảnh nằm ở giao diện.

import { extractJson } from './promptTool'
import type { PriceTable } from './cost'

export interface SceneSource {
  /** Số cảnh theo kịch bản (1, 2, ...). */
  no: number
  /** Mốc thời gian ghi trong kịch bản, nếu có. */
  time: string
  /** Mô tả hình ảnh (dòng "Hình:"). */
  visual: string
  /** Lời thoại hoặc lời dẫn (dòng "Lời:"). */
  voice: string
  /** Chữ trên màn hình. */
  onscreen: string
}

export const BATCH_SCENES_MAX = 60
const FIELD_MAX = 1500

const clip = (s: string, n = FIELD_MAX): string => s.replace(/\s+/g, ' ').trim().slice(0, n)

/**
 * Đọc các cảnh theo khuôn kịch bản của app: "## Cảnh 1 (0:00 - 0:05)" rồi các dòng "- Hình:", "- Lời:",
 * "- Chữ trên màn hình:". Cũng nhận "Cảnh 1:" không có dấu #, và "Scene 1". Không thấy cảnh nào thì trả về rỗng.
 */
export function splitScenes(text: string): SceneSource[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  const out: SceneSource[] = []
  let cur: SceneSource | null = null
  let extra: string[] = []
  const close = (): void => {
    if (!cur) return
    if (!cur.visual && extra.length) cur.visual = clip(extra.join(' '))
    if (cur.visual || cur.voice) out.push(cur)
    cur = null
    extra = []
  }
  for (const raw of lines) {
    const line = raw.trim()
    const head = /^(?:#{1,4}\s*)?\**\s*(?:cảnh|canh|scene|phân cảnh)\s*(\d{1,3})\s*\**\s*(?:[:.)-]\s*)?(?:\(([^)]*)\))?\s*(.*)$/i.exec(line)
    if (head) {
      close()
      cur = { no: Number(head[1]), time: clip(head[2] ?? '', 40), visual: '', voice: '', onscreen: '' }
      const rest = clip((head[3] ?? '').replace(/^[:\-–\s]+/, ''))
      if (rest) extra.push(rest)
      continue
    }
    if (/^#{1,4}\s/.test(line)) {
      // Tiêu đề khác (Gợi ý tiêu đề, ảnh bìa...) kết thúc cảnh đang đọc.
      close()
      continue
    }
    if (!cur || !line) continue
    const body = line.replace(/^[-*+•]\s*/, '').replace(/\*\*/g, '')
    const m = /^(hình|hình ảnh|visual|cảnh quay|lời|lời thoại|lời dẫn|voice|thoại|chữ trên màn hình|chữ|text)\s*:\s*(.*)$/i.exec(body)
    if (m) {
      const key = m[1]!.toLowerCase()
      const val = clip(m[2] ?? '')
      if (/^(hình|visual|cảnh quay)/.test(key)) cur.visual = clip(`${cur.visual} ${val}`)
      else if (/^(lời|voice|thoại)/.test(key)) cur.voice = clip(`${cur.voice} ${val}`)
      else cur.onscreen = clip(`${cur.onscreen} ${val}`, 300)
    } else extra.push(body)
  }
  close()
  return out.slice(0, BATCH_SCENES_MAX)
}

export interface BatchStyle {
  /** Phong cách chung cho mọi ảnh, ví dụ "hoạt hình 2D màu ấm, nét đơn giản". */
  style: string
  /** Nhân vật và bối cảnh cần giữ giống nhau qua các cảnh. */
  characters: string
  aspect: string
  /** Có vẽ "Chữ trên màn hình" vào ảnh không. */
  withText: boolean
}

export const BATCH_SYSTEM = `You are a storyboard artist and prompt engineer for image generation models (Gemini).
You turn the scenes of a Vietnamese video script into English image prompts, one per scene, that look like one consistent series.
Rules:
- Each prompt describes one still frame for that scene: subject, action, setting, camera framing, lighting, mood.
- Repeat the same style words and the same character descriptions (age, hair, clothes, colors) in every prompt so characters look the same in every image.
- Do not add captions, subtitles, logos or watermarks unless the scene's on-screen text is provided and text is allowed; then render that Vietnamese text exactly, with correct diacritics.
- Do not depict real, identifiable private people. Keep content safe for general audiences.
- End every prompt with the aspect ratio in words.
- Answer with ONE JSON object only, no Markdown fence, no extra text, in exactly this shape:
{"scenes": [{"no": 1, "prompt": "English prompt", "prompt_vi": "short Vietnamese summary of the image"}]}
Return exactly one item per scene given, in the same order, with the same "no".`

export function buildBatchRequest(scenes: readonly SceneSource[], s: BatchStyle, title = ''): string {
  const lines = [
    title ? `Script title: ${clip(title, 200)}` : '',
    `Aspect ratio: ${s.aspect}`,
    `Shared style for all images: ${clip(s.style, 600) || 'choose one fitting style and keep it for every scene'}`,
    `Characters and places to keep consistent: ${clip(s.characters, 1200) || 'infer from the script and keep consistent'}`,
    `On-screen text: ${s.withText ? 'render it in the image when a scene has it' : 'do not put any text in the images'}`,
    '',
    'Scenes:'
  ]
  for (const sc of scenes) {
    lines.push(`Scene ${sc.no}${sc.time ? ` (${sc.time})` : ''}`)
    if (sc.visual) lines.push(`- Visual (Vietnamese): ${sc.visual}`)
    if (sc.voice) lines.push(`- Narration (Vietnamese, for context only): ${clip(sc.voice, 400)}`)
    if (s.withText && sc.onscreen) lines.push(`- On-screen text: ${sc.onscreen}`)
  }
  return lines.filter((l, i) => l !== '' || i > 0).join('\n')
}

export interface ScenePrompt {
  no: number
  prompt: string
  promptVi: string
}

/** Đọc câu trả lời JSON; chỉ nhận cảnh có trong danh sách đã gửi. */
export function parseBatchPrompts(text: string, wanted: readonly number[]): ScenePrompt[] {
  const data = extractJson(text)
  const list = data && typeof data === 'object' && Array.isArray((data as { scenes?: unknown }).scenes) ? (data as { scenes: unknown[] }).scenes : []
  const out: ScenePrompt[] = []
  for (const raw of list) {
    if (!raw || typeof raw !== 'object') continue
    const o = raw as Record<string, unknown>
    const no = typeof o['no'] === 'number' ? Math.round(o['no']) : Number(o['no'])
    const prompt = typeof o['prompt'] === 'string' ? o['prompt'].trim().slice(0, 4000) : ''
    if (!wanted.includes(no) || !prompt || out.some((x) => x.no === no)) continue
    out.push({ no, prompt, promptVi: typeof o['prompt_vi'] === 'string' ? o['prompt_vi'].trim().slice(0, 1000) : '' })
  }
  return out
}

const ASPECT_WORDS: Record<string, string> = {
  '16:9': 'wide 16:9 aspect ratio',
  '9:16': 'vertical 9:16 aspect ratio',
  '1:1': 'square 1:1 aspect ratio',
  '4:5': 'portrait 4:5 aspect ratio',
  '3:4': 'portrait 3:4 aspect ratio',
  '4:3': '4:3 aspect ratio'
}

/**
 * Prompt ghép nhanh, không gọi AI: mô tả hình tiếng Việt kèm phong cách và nhân vật chung. Gemini đọc được
 * tiếng Việt nên dùng được ngay; muốn prompt tiếng Anh chi tiết hơn thì bấm AI viết prompt.
 */
export function quickPrompt(sc: SceneSource, s: BatchStyle): string {
  const parts = [
    sc.visual || sc.voice,
    s.characters ? `Nhân vật, bối cảnh giữ giống nhau: ${clip(s.characters, 600)}.` : '',
    s.style ? `Phong cách: ${clip(s.style, 300)}.` : '',
    s.withText && sc.onscreen ? `Chữ trong ảnh, đúng dấu tiếng Việt: "${sc.onscreen}".` : 'Không có chữ, logo hay hình mờ trong ảnh.',
    ASPECT_WORDS[s.aspect] ?? ''
  ]
  return parts.filter(Boolean).join(' ')
}

export interface BatchEstimate {
  images: number
  calls: number
  /** Giá mỗi ảnh theo bảng giá, null nếu chưa có giá. */
  perImage: number | null
  total: number | null
}

/** Ước tính: số ảnh = số cảnh chọn x số ảnh mỗi cảnh; tiền = số ảnh x giá mỗi ảnh anh đã nhập ở Chi phí. */
export function estimateBatch(scenes: number, perScene: number, prices: PriceTable, model: string): BatchEstimate {
  const images = Math.max(0, scenes) * Math.max(1, perScene)
  const p = prices[`google|${model}`]
  const perImage = p && p.image > 0 ? p.image : null
  return { images, calls: images, perImage, total: perImage === null ? null : Math.round(images * perImage * 10000) / 10000 }
}

/** Lỗi hết hạn mức hay bị giới hạn lượt của Google: dừng cả đợt, không chạy tiếp các cảnh sau. */
export function isQuotaError(error: string): boolean {
  return /(429|quota|RESOURCE_EXHAUSTED|hết lượt|hết hạn mức|rate limit|billing)/i.test(error)
}

export const QUOTA_HELP =
  'Khóa Google đang hết hạn mức (hay gặp với khóa gói miễn phí). App đã dừng đợt này và giữ các ảnh đã tạo. Anh bật thanh toán cho dự án của khóa ở Google AI Studio (aistudio.google.com, mục Billing) hoặc chờ hạn mức làm mới, rồi bấm Chạy tiếp.'
