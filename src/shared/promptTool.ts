// Công cụ chuẩn hoá prompt ảnh (giai đoạn 2): từ mô tả ngắn tiếng Việt ra prompt tiếng Anh
// có cấu trúc, kèm bản dịch. Không phụ thuộc Electron hay React.

export const PROMPT_PARTS = [
  { key: 'subject', label: 'Chủ thể', en: 'Subject' },
  { key: 'action', label: 'Hành động, tư thế', en: 'Action and pose' },
  { key: 'setting', label: 'Bối cảnh, nền', en: 'Setting' },
  { key: 'lighting', label: 'Ánh sáng', en: 'Lighting' },
  { key: 'camera', label: 'Góc máy, bố cục', en: 'Camera and composition' },
  { key: 'style', label: 'Phong cách, chất liệu', en: 'Style' },
  { key: 'colors', label: 'Bảng màu', en: 'Color palette' },
  { key: 'mood', label: 'Cảm xúc', en: 'Mood' },
  { key: 'details', label: 'Chi tiết cần có', en: 'Details' },
  { key: 'avoid', label: 'Tránh', en: 'Avoid' }
] as const

export type PartKey = (typeof PROMPT_PARTS)[number]['key']
export type PromptParts = Record<PartKey, string>

export const STYLE_PRESETS: readonly string[] = [
  'Ảnh chụp chân thực',
  'Điện ảnh',
  'Minh hoạ phẳng',
  '3D hoạt hình',
  'Tranh màu nước',
  'Anime',
  'Ảnh sản phẩm'
]

export const ASPECTS = ['16:9', '9:16', '1:1', '4:5'] as const
export type Aspect = (typeof ASPECTS)[number]

export const TARGETS = [
  { id: 'gemini', label: 'Gemini' },
  { id: 'gpt-image', label: 'GPT Image' },
  { id: 'midjourney', label: 'Midjourney' },
  { id: 'grok', label: 'Grok Imagine' },
  { id: 'chung', label: 'Dùng chung' }
] as const
export type TargetModel = (typeof TARGETS)[number]['id']

export interface StandardizeInput {
  description: string
  style: string
  aspect: Aspect
  target: TargetModel
  /** Có gửi kèm ảnh mẫu: mô tả lúc này là điều muốn đổi so với ảnh. */
  withImage: boolean
}

export interface StandardizedPrompt {
  prompt: string
  promptVi: string
  parts: PromptParts
  variants: { label: string; prompt: string }[]
  notes: string
}

export const STANDARDIZE_SYSTEM = `You are an expert prompt engineer for image generation models (Gemini, GPT Image, Midjourney, Grok).
You turn a short Vietnamese request into one detailed, well-structured English image prompt.
Rules:
- Keep the user's intent. Add concrete visual details (subject, pose, setting, light, lens, composition, style, colors, mood) that make the image clear and attractive.
- Do not add text, captions, logos or watermarks to the image unless the request asks for them.
- Do not depict real, identifiable private people. Keep content safe for general audiences.
- Answer with ONE JSON object only, no Markdown fence, no extra text, in exactly this shape:
{"prompt": "final English prompt, one paragraph",
 "prompt_vi": "Vietnamese translation of the final prompt",
 "parts": {"subject": "", "action": "", "setting": "", "lighting": "", "camera": "", "style": "", "colors": "", "mood": "", "details": "", "avoid": ""},
 "variants": [{"label": "Điện ảnh", "prompt": "more cinematic English version"}, {"label": "Đơn giản", "prompt": "shorter, simpler English version"}],
 "notes": "one or two short sentences in Vietnamese: what you assumed, or what the user could add"}
All "parts" values are short English phrases.`

const TARGET_HINT: Record<TargetModel, string> = {
  gemini: 'Target model: Gemini image generation. State the aspect ratio in words at the end of the prompt.',
  'gpt-image': 'Target model: GPT Image. State the aspect ratio in words at the end of the prompt.',
  midjourney: 'Target model: Midjourney. End the final prompt and each variant with the parameter --ar <ratio>.',
  grok: 'Target model: Grok Imagine (xAI). Write natural descriptive sentences and state the aspect ratio in words at the end of the prompt.',
  chung: 'Target: any image model. State the aspect ratio in words at the end of the prompt.'
}

export function buildStandardizeRequest(input: StandardizeInput): string {
  return [
    input.withImage
      ? 'I attached a reference image. Recreate its subject, composition, lighting, colors and style as a prompt, applying the changes below.'
      : 'Write the image prompt for this request.',
    `${input.withImage ? 'Changes I want' : 'Request'} (Vietnamese): ${input.description.trim() || '(none, describe the reference image as is)'}`,
    `Style: ${input.style.trim() || 'choose the most fitting style'}`,
    `Aspect ratio: ${input.aspect}`,
    TARGET_HINT[input.target]
  ].join('\n')
}

function str(v: unknown, max = 4000): string {
  return typeof v === 'string' ? v.trim().slice(0, max) : ''
}

/** Lấy khối JSON trong câu trả lời: bỏ rào ```json, cắt từ dấu { đầu tới dấu } cuối. */
export function extractJson(text: string): unknown {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text)
  const source = fenced ? (fenced[1] as string) : text
  const start = source.indexOf('{')
  const end = source.lastIndexOf('}')
  if (start === -1 || end <= start) return undefined
  try {
    return JSON.parse(source.slice(start, end + 1))
  } catch {
    return undefined
  }
}

export function emptyParts(): PromptParts {
  return Object.fromEntries(PROMPT_PARTS.map((p) => [p.key, ''])) as PromptParts
}

/** Đọc kết quả của model. Không đọc được JSON thì coi cả câu trả lời là prompt. */
export function parseStandardized(text: string): StandardizedPrompt | null {
  const data = extractJson(text)
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    const plain = text.trim()
    return plain ? { prompt: plain.slice(0, 4000), promptVi: '', parts: emptyParts(), variants: [], notes: '' } : null
  }
  const o = data as Record<string, unknown>
  const prompt = str(o['prompt'])
  if (!prompt) return null
  const partsRaw = o['parts'] !== null && typeof o['parts'] === 'object' ? (o['parts'] as Record<string, unknown>) : {}
  const parts = emptyParts()
  for (const p of PROMPT_PARTS) parts[p.key] = str(partsRaw[p.key], 600)
  const variants = (Array.isArray(o['variants']) ? o['variants'] : [])
    .map((v) => (v !== null && typeof v === 'object' ? (v as Record<string, unknown>) : {}))
    .map((v) => ({ label: str(v['label'], 40) || 'Phương án', prompt: str(v['prompt']) }))
    .filter((v) => v.prompt)
    .slice(0, 4)
  return { prompt, promptVi: str(o['prompt_vi']), parts, variants, notes: str(o['notes'], 600) }
}

/** Ghép lại prompt tiếng Anh từ các ô anh đã sửa, không cần gọi AI. */
export function assemblePrompt(parts: PromptParts, aspect: Aspect, target: TargetModel): string {
  const p = (k: PartKey): string => parts[k].trim().replace(/[.\s]+$/, '')
  const head = [p('subject'), p('action')].filter(Boolean).join(', ')
  const pieces = [
    head,
    p('setting') && `Setting: ${p('setting')}`,
    p('lighting') && `Lighting: ${p('lighting')}`,
    p('camera') && `Camera: ${p('camera')}`,
    p('style') && `Style: ${p('style')}`,
    p('colors') && `Color palette: ${p('colors')}`,
    p('mood') && `Mood: ${p('mood')}`,
    p('details') && `Details: ${p('details')}`,
    p('avoid') && `Avoid: ${p('avoid')}`
  ].filter(Boolean)
  const body = pieces.join('. ')
  if (!body) return ''
  return target === 'midjourney' ? `${body} --ar ${aspect}` : `${body}. Aspect ratio ${aspect}.`
}
