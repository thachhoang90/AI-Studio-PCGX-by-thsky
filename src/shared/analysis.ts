// Phân tích ảnh và thiết kế bằng AI (bản 1.0.2): từ một ảnh ra mô tả chính xác và prompt để tạo lại;
// tái hiện một mẫu thiết kế với nội dung mới; gợi ý ý tưởng thiết kế kèm prompt. Không phụ thuộc Electron hay React.

import { PROMPT_PARTS, emptyParts, extractJson, type PromptParts, type TargetModel } from './promptTool'

export type AnalyzeMode = 'anh' | 'thiet-ke'

export interface ImageAnalysis {
  /** Mô tả chi tiết bằng tiếng Việt. */
  description: string
  prompt: string
  promptVi: string
  parts: PromptParts
  palette: string[]
  /** Chữ đọc được trong ảnh, giữ nguyên văn. */
  texts: string[]
  /** Bố cục (chủ yếu cho mẫu thiết kế), tiếng Việt. */
  layout: string
  /** Kiểu chữ, tiếng Việt. */
  typography: string
  negative: string
  notes: string
}

const JSON_SHAPE = `{"description_vi": "detailed description in Vietnamese, 5 to 10 sentences, covering every visible element",
 "prompt": "one detailed English prompt that recreates the image as closely as possible",
 "prompt_vi": "Vietnamese translation of the prompt",
 "parts": {"subject": "", "action": "", "setting": "", "lighting": "", "camera": "", "style": "", "colors": "", "mood": "", "details": "", "avoid": ""},
 "palette": ["#RRGGBB", "up to 6 main colors"],
 "text_in_image": ["every piece of readable text, verbatim"],
 "layout_vi": "layout in Vietnamese: where each block sits, margins, alignment, hierarchy",
 "typography_vi": "font styles in Vietnamese: serif or sans, weight, size ratio, effects",
 "negative": "English negative prompt: things to avoid",
 "notes": "one or two short Vietnamese sentences: anything uncertain"}`

/** Khuôn JSON dùng chung, để câu trả lời chép từ trang chat cũng đọc được. */
export const ANALYSIS_JSON_SHAPE = JSON_SHAPE

export const ANALYZE_SYSTEM = `You are an expert visual analyst and prompt engineer for image generation models (Gemini, GPT Image, Midjourney).
You look at the attached image and describe it precisely enough that an AI image model can recreate it.
Rules:
- Describe only what is visible. Be concrete: subjects, count, positions, pose, clothing, materials, background, light direction and quality, lens and angle, composition, style or medium, colors, mood, small details.
- For designs (posters, banners, thumbnails, social posts, slides), also describe the layout grid, text blocks, typography and graphic elements.
- Copy readable text exactly as it appears. Do not invent text that is not there.
- Do not identify real people by name; describe them generically (age range, appearance, clothing).
- Answer with ONE JSON object only, no Markdown fence, no extra text, in exactly this shape:
${JSON_SHAPE}
All "parts" values are short English phrases.`

const TARGET_HINT: Record<TargetModel, string> = {
  gemini: 'Target model for the prompt: Gemini image generation.',
  'gpt-image': 'Target model for the prompt: GPT Image.',
  midjourney: 'Target model for the prompt: Midjourney. End the prompt with --ar <ratio>.',
  grok: 'Target model for the prompt: Grok Imagine (xAI).',
  chung: 'Target: any image model.'
}

export interface AnalyzeInput {
  mode: AnalyzeMode
  target: TargetModel
  /** Điều anh muốn AI chú ý thêm, tiếng Việt. */
  focus: string
  aspect: string
}

/** fontRule: ràng buộc font quy định (bản 1.2.2), rỗng khi công tắc tắt. Chỉ áp cho mẫu thiết kế. */
export function buildAnalyzeRequest(input: AnalyzeInput, fontRule = ''): string {
  return [
    input.mode === 'thiet-ke'
      ? 'Analyze the attached design (poster, banner, thumbnail, social post or similar) so it can be recreated with the same layout and style.'
      : 'Analyze the attached image so it can be recreated as closely as possible.',
    input.focus.trim() ? `Pay extra attention to (Vietnamese): ${input.focus.trim()}` : '',
    `Aspect ratio for the prompt: ${input.aspect}. State it in words at the end of the prompt unless the target uses --ar.`,
    TARGET_HINT[input.target],
    input.mode === 'thiet-ke' && fontRule
      ? `${fontRule}\nDescribe the reference typography faithfully in typography_vi, then name which listed font is the closest match for each text block. The recreation prompt must use the listed fonts instead of the reference fonts.`
      : ''
  ]
    .filter(Boolean)
    .join('\n')
}

function str(v: unknown, max = 4000): string {
  return typeof v === 'string' ? v.trim().slice(0, max) : ''
}

function strList(v: unknown, maxItems: number, max = 300): string[] {
  return (Array.isArray(v) ? v : []).map((x) => str(x, max)).filter(Boolean).slice(0, maxItems)
}

/** Đọc kết quả phân tích (từ API hoặc chép từ trang chat). Trả null khi không phải khuôn phân tích. */
export function parseAnalysis(text: string): ImageAnalysis | null {
  const data = extractJson(text)
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null
  const o = data as Record<string, unknown>
  const prompt = str(o['prompt'])
  const description = str(o['description_vi'] ?? o['description'], 6000)
  if (!prompt || !description) return null
  const partsRaw = o['parts'] !== null && typeof o['parts'] === 'object' ? (o['parts'] as Record<string, unknown>) : {}
  const parts = emptyParts()
  for (const p of PROMPT_PARTS) parts[p.key] = str(partsRaw[p.key], 600)
  return {
    description,
    prompt,
    promptVi: str(o['prompt_vi']),
    parts,
    palette: strList(o['palette'], 8, 20).filter((c) => /^#[0-9a-f]{6}$/i.test(c)),
    texts: strList(o['text_in_image'], 30),
    layout: str(o['layout_vi'], 2000),
    typography: str(o['typography_vi'], 1000),
    negative: str(o['negative'], 1000),
    notes: str(o['notes'], 600)
  }
}

// ---------- Tái hiện mẫu thiết kế với nội dung mới ----------

export interface RemakeInput {
  /** Chữ mới trên thiết kế, mỗi dòng một khối chữ. */
  newText: string
  /** Chủ đề, thương hiệu, sản phẩm mới. */
  subject: string
  colors: string
  notes: string
  closeness: 'giong' | 'cam-hung'
  aspect: string
  target: TargetModel
}

export const REMAKE_SYSTEM = `You are an expert graphic designer and prompt engineer for image generation models.
You get an analysis of a reference design (and usually the design itself) plus the new content the user wants.
Write one English prompt that recreates the reference layout, style, typography and color treatment with the new content.
Rules:
- Put every new text block in double quotes inside the prompt, exactly as given, and say where it goes and how it looks.
- Keep text short and legible; image models render long text poorly, so keep at most the blocks given.
- Do not copy logos, brand names or trademarks from the reference unless the user gives them as new content.
- Answer with ONE JSON object only, no Markdown fence, no extra text, in exactly this shape:
{"prompt": "final English prompt, one paragraph",
 "prompt_vi": "Vietnamese translation of the final prompt",
 "parts": {"subject": "", "action": "", "setting": "", "lighting": "", "camera": "", "style": "", "colors": "", "mood": "", "details": "", "avoid": ""},
 "variants": [{"label": "Tối giản", "prompt": "a simpler English version"}, {"label": "Nổi bật", "prompt": "a bolder English version"}],
 "notes": "one or two short Vietnamese sentences: what you assumed"}`

export function buildRemakeRequest(analysis: ImageAnalysis, input: RemakeInput, fontRule = ''): string {
  return [
    input.closeness === 'giong'
      ? 'Recreate the reference design as closely as possible: same layout, proportions, style and typography, only the content changes.'
      : 'Use the reference design as inspiration: keep its overall style and mood, the layout may change to fit the new content.',
    `Reference analysis (layout): ${analysis.layout || '(not given)'}`,
    `Reference analysis (typography): ${analysis.typography || '(not given)'}`,
    `Reference analysis (prompt): ${analysis.prompt}`,
    analysis.palette.length ? `Reference palette: ${analysis.palette.join(', ')}` : '',
    analysis.texts.length ? `Reference text blocks (to be replaced): ${analysis.texts.map((t) => `"${t}"`).join(', ')}` : '',
    `New subject or brand (Vietnamese): ${input.subject.trim() || '(keep the same kind of subject)'}`,
    `New text blocks, one per line (keep exactly, including Vietnamese diacritics):\n${input.newText.trim() || '(no text)'}`,
    `Colors: ${input.colors.trim() || 'keep the reference palette'}`,
    input.notes.trim() ? `Other wishes (Vietnamese): ${input.notes.trim()}` : '',
    `Aspect ratio: ${input.aspect}`,
    TARGET_HINT[input.target],
    fontRule ? `${fontRule}\nThis overrides the reference typography: keep the reference hierarchy and weights, but set every text block in the listed fonts.` : ''
  ]
    .filter(Boolean)
    .join('\n')
}

// ---------- Gợi ý ý tưởng thiết kế ----------

export const DESIGN_KINDS = [
  { id: 'youtube', label: 'Ảnh bìa YouTube', aspect: '16:9' },
  { id: 'social', label: 'Bài đăng mạng xã hội', aspect: '1:1' },
  { id: 'story', label: 'Story, Reels, TikTok', aspect: '9:16' },
  { id: 'poster', label: 'Poster, áp phích', aspect: '4:5' },
  { id: 'banner', label: 'Banner web', aspect: '16:9' },
  { id: 'slide', label: 'Bìa slide, bài giảng', aspect: '16:9' },
  { id: 'logo', label: 'Logo, biểu tượng', aspect: '1:1' },
  { id: 'invite', label: 'Thiệp, thư mời', aspect: '4:5' }
] as const
export type DesignKind = (typeof DESIGN_KINDS)[number]['id']

export interface IdeaBrief {
  kind: DesignKind
  topic: string
  text: string
  style: string
  colors: string
  audience: string
  count: number
  aspect: string
  target: TargetModel
}

export interface DesignIdea {
  title: string
  concept: string
  layout: string
  palette: string[]
  fonts: string
  text: string[]
  prompt: string
  promptVi: string
}

export const IDEAS_SYSTEM = `You are a creative director and prompt engineer for image generation models, working for a Vietnamese creator.
You propose distinct design ideas for a brief and write a ready-to-use English image prompt for each.
Rules:
- Ideas must be clearly different from each other (concept, layout, style), all fitting the brief and audience.
- Text that appears on the design stays in the user's language with correct Vietnamese diacritics, short and legible; put it in double quotes inside the prompt.
- Do not use real brands, logos or real people unless the brief gives them.
- Answer with ONE JSON object only, no Markdown fence, no extra text, in exactly this shape:
{"ideas": [{"title": "short Vietnamese name of the idea",
 "concept_vi": "the idea in 2 sentences, Vietnamese",
 "layout_vi": "layout in Vietnamese",
 "palette": ["#RRGGBB"],
 "fonts_vi": "font suggestion in Vietnamese",
 "text": ["text blocks on the design"],
 "prompt": "detailed English image prompt",
 "prompt_vi": "Vietnamese translation of the prompt"}]}`

export function buildIdeasRequest(b: IdeaBrief, fontRule = ''): string {
  const kind = DESIGN_KINDS.find((k) => k.id === b.kind)?.label ?? b.kind
  return [
    `Design type (Vietnamese): ${kind}`,
    `Topic (Vietnamese): ${b.topic.trim()}`,
    `Text to show (Vietnamese, may be empty): ${b.text.trim() || '(suggest a short headline)'}`,
    `Style wishes: ${b.style.trim() || 'your choice, varied across ideas'}`,
    `Colors: ${b.colors.trim() || 'your choice'}`,
    `Audience: ${b.audience.trim() || 'general Vietnamese audience'}`,
    `Number of ideas: ${Math.max(1, Math.min(6, Math.round(b.count)))}`,
    `Aspect ratio: ${b.aspect}. State it in words at the end of each prompt unless the target uses --ar.`,
    TARGET_HINT[b.target],
    fontRule ? `${fontRule}\nThe "fonts_vi" field of each idea must only name fonts from this list.` : ''
  ]
    .filter(Boolean)
    .join('\n')
}

export function parseIdeas(text: string): DesignIdea[] {
  const data = extractJson(text)
  const list = data && typeof data === 'object' && !Array.isArray(data) ? (data as Record<string, unknown>)['ideas'] : Array.isArray(data) ? data : undefined
  return (Array.isArray(list) ? list : [])
    .map((v) => (v !== null && typeof v === 'object' ? (v as Record<string, unknown>) : {}))
    .map((o) => ({
      title: str(o['title'], 80) || 'Ý tưởng',
      concept: str(o['concept_vi'] ?? o['concept'], 1000),
      layout: str(o['layout_vi'] ?? o['layout'], 1000),
      palette: strList(o['palette'], 8, 20).filter((c) => /^#[0-9a-f]{6}$/i.test(c)),
      fonts: str(o['fonts_vi'] ?? o['fonts'], 300),
      text: strList(o['text'], 10),
      prompt: str(o['prompt']),
      promptVi: str(o['prompt_vi'])
    }))
    .filter((i) => i.prompt)
    .slice(0, 6)
}
