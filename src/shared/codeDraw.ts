// Vẽ bằng mã (bản 1.2.3): model chữ (KingOfAPI hoặc khóa chính thức) viết thiết kế dạng SVG,
// app vẽ SVG thành ảnh PNG. Hợp với poster, banner, thiệp, infographic, logo, bìa có chữ;
// chữ tiếng Việt in đúng và dùng được font quy định. Không hợp với ảnh chụp, cảnh vật, nhân vật chi tiết.
// Phần này không phụ thuộc Electron hay trình duyệt để chạy bài thử tự động.

import type { ImageAnalysis, RemakeInput, DesignIdea, DesignKind } from './analysis'
import { DESIGN_KINDS } from './analysis'
import { FONT_CATEGORIES, FONT_ROLES, type FontEntry } from './fonts'

export const DRAW_ASPECTS = ['16:9', '9:16', '1:1', '4:5', '3:4', 'A4'] as const
export type DrawAspect = (typeof DRAW_ASPECTS)[number]

export const DRAW_SIZES: Record<DrawAspect, { w: number; h: number; label: string }> = {
  '16:9': { w: 1600, h: 900, label: '16:9 (1600 x 900)' },
  '9:16': { w: 1080, h: 1920, label: '9:16 (1080 x 1920)' },
  '1:1': { w: 1080, h: 1080, label: '1:1 (1080 x 1080)' },
  '4:5': { w: 1080, h: 1350, label: '4:5 (1080 x 1350)' },
  '3:4': { w: 1200, h: 1600, label: '3:4 (1200 x 1600)' },
  A4: { w: 1240, h: 1754, label: 'A4 dọc (1240 x 1754)' }
}

export function isDrawAspect(v: unknown): v is DrawAspect {
  return typeof v === 'string' && (DRAW_ASPECTS as readonly string[]).includes(v)
}

export function drawAspectOf(aspect: string): DrawAspect {
  return isDrawAspect(aspect) ? aspect : '4:5'
}

export interface DrawBrief {
  kind: DesignKind | 'infographic' | 'tu-do'
  topic: string
  /** Chữ trên thiết kế, mỗi dòng một khối. */
  texts: string
  colors: string
  style: string
  notes: string
  aspect: DrawAspect
}

export const DRAW_KINDS: readonly { id: DrawBrief['kind']; label: string }[] = [
  ...DESIGN_KINDS.map((k) => ({ id: k.id, label: k.label })),
  { id: 'infographic', label: 'Infographic' },
  { id: 'tu-do', label: 'Tự do' }
]

export function emptyDrawBrief(): DrawBrief {
  return { kind: 'poster', topic: '', texts: '', colors: '', style: '', notes: '', aspect: '4:5' }
}

/** Font có sẵn trên Windows và đủ dấu tiếng Việt, dùng khi chưa bật font quy định. */
export const SYSTEM_FONTS = '"Segoe UI", Arial, Tahoma, Verdana (sans-serif); "Times New Roman", Georgia (serif); "Segoe Script" (script); Consolas (monospace)'

export const DRAW_SYSTEM = `You are a senior graphic designer who designs directly in SVG code for a Vietnamese creator.
You produce one finished, publication-quality design as a single standalone SVG.
Rules:
- Answer with the SVG only, inside one \`\`\`svg fenced block. No explanation before or after.
- Root element: <svg xmlns="http://www.w3.org/2000/svg" width="W" height="H" viewBox="0 0 W H"> with the exact size given.
- Allowed: rect, circle, ellipse, line, polyline, polygon, path, g, defs, linearGradient, radialGradient, pattern, clipPath, mask, filter (drop shadow, blur, noise), text, tspan, use, symbol, style (plain CSS only).
- Forbidden: script, event attributes, foreignObject, animation, external links, external images, @import, url() pointing to the web. Do not embed photos; draw illustrations and icons with vector shapes.
- Text: keep every given text block exactly, with correct Vietnamese diacritics. Use <text>/<tspan> with explicit x, y, font-family, font-size, font-weight, fill and text-anchor. Break long lines manually with <tspan x="..." dy="...">. Every line must fit inside the canvas with at least 5% margin; text never overlaps other text. Estimate width as about 0.55 x font-size per character for sans fonts.
- Design quality: a clear focal point and visual hierarchy (headline, sub-heading, details, call to action), an aligned grid, generous whitespace, 2 to 4 main colors plus neutrals with strong contrast for legibility, decorative shapes, gradients or patterns that fit the theme, consistent corner radius and spacing.
- Fonts: follow the font instruction in the request exactly.`

/** Ràng buộc font cho bản vẽ: tên font-family đúng như danh sách; rỗng thì dùng font hệ thống. */
export function drawFontRule(fonts: readonly FontEntry[]): string {
  if (!fonts.length)
    return `Fonts: use only these system fonts, which support Vietnamese: ${SYSTEM_FONTS}. Write font-family with a fallback, for example font-family="'Segoe UI', Arial, sans-serif".`
  const lines = fonts.map((f) => {
    const cat = FONT_CATEGORIES.find((c) => c.id === f.category)!
    const role = FONT_ROLES.find((r) => r.id === f.role)!
    return `- font-family="'${f.family}'" (${cat.en}): use for ${role.en}`
  })
  return [
    'Fonts (mandatory): every <text> must use ONLY these font families, written exactly as below (the app embeds the font files). No other typeface:',
    ...lines,
    `Add a generic fallback after the name, for example font-family="'${fonts[0]!.family}', sans-serif".`
  ].join('\n')
}

function sizeLine(aspect: DrawAspect): string {
  const s = DRAW_SIZES[aspect]
  return `Canvas: width ${s.w}, height ${s.h} (aspect ${aspect}).`
}

export function buildDrawRequest(b: DrawBrief, fontInstruction: string, context: string[] = []): string {
  const kind = DRAW_KINDS.find((k) => k.id === b.kind)?.label ?? b.kind
  const texts = b.texts
    .split('\n')
    .map((t) => t.trim())
    .filter(Boolean)
  return [
    `Design type (Vietnamese): ${kind}`,
    sizeLine(b.aspect),
    `Topic (Vietnamese): ${b.topic.trim() || '(see text blocks)'}`,
    texts.length
      ? `Text blocks, in order of importance, keep exactly (one per line):\n${texts.map((t) => `"${t}"`).join('\n')}`
      : 'Text blocks: write one short, strong Vietnamese headline and at most one supporting line that fit the topic.',
    `Colors: ${b.colors.trim() || 'your choice, fitting the topic'}`,
    `Style: ${b.style.trim() || 'modern, clean, eye-catching'}`,
    b.notes.trim() ? `Other wishes (Vietnamese): ${b.notes.trim()}` : '',
    ...context,
    fontInstruction
  ]
    .filter(Boolean)
    .join('\n')
}

/** Từ một mẫu đã phân tích và nội dung mới (Theo mẫu có sẵn): dựng lại bố cục mẫu bằng SVG. */
export function drawFromAnalysis(a: ImageAnalysis, input: RemakeInput): { brief: DrawBrief; context: string[] } {
  return {
    brief: {
      kind: 'tu-do',
      topic: input.subject,
      texts: input.newText,
      colors: input.colors || (a.palette.length ? `keep the reference palette: ${a.palette.join(', ')}` : ''),
      style: input.closeness === 'giong' ? 'recreate the reference design as closely as possible' : 'inspired by the reference design',
      notes: input.notes,
      aspect: drawAspectOf(input.aspect)
    },
    context: [
      'A reference design is attached (when an image is attached) and analysed below. Recreate its layout, proportions, shapes, color treatment and typographic hierarchy in SVG, replacing the content with the new text blocks.',
      a.layout ? `Reference layout (Vietnamese): ${a.layout}` : '',
      a.typography ? `Reference typography (Vietnamese): ${a.typography}` : '',
      `Reference description: ${a.description.slice(0, 1500) || a.prompt.slice(0, 1500)}`,
      a.texts.length ? `Reference text blocks (to replace): ${a.texts.map((t) => `"${t}"`).join(', ')}` : ''
    ].filter(Boolean)
  }
}

/** Từ một ý tưởng (Gợi ý ý tưởng): vẽ ý tưởng đó bằng SVG. */
export function drawFromIdea(idea: DesignIdea, kind: DesignKind, aspect: string, topic: string): { brief: DrawBrief; context: string[] } {
  return {
    brief: {
      kind,
      topic: `${topic}. ${idea.title}`,
      texts: idea.text.join('\n'),
      colors: idea.palette.join(', '),
      style: idea.concept,
      notes: '',
      aspect: drawAspectOf(aspect)
    },
    context: [
      idea.layout ? `Layout (Vietnamese): ${idea.layout}` : '',
      idea.fonts ? `Typography idea (Vietnamese): ${idea.fonts}` : '',
      `Visual idea: ${idea.prompt.slice(0, 1500)}`
    ].filter(Boolean)
  }
}

export function buildDrawReviseRequest(svg: string, instruction: string, fontInstruction: string): string {
  return [
    'Here is the current SVG design:',
    '```svg',
    svg,
    '```',
    `Change it as follows (Vietnamese): ${instruction.trim()}`,
    'Keep everything that was not asked to change, keep the same canvas size, and keep every text exactly unless asked. Return the complete new SVG only.',
    fontInstruction
  ].join('\n')
}

export const SVG_MAX = 400_000

/** Lấy khối SVG trong câu trả lời (có hoặc không có rào ```svg). */
export function extractSvg(text: string): string | null {
  const fenced = /```(?:svg|xml|html)?\s*([\s\S]*?)```/i.exec(text)
  const src = fenced && fenced[1]!.includes('<svg') ? fenced[1]! : text
  const start = src.search(/<svg[\s>]/i)
  const end = src.toLowerCase().lastIndexOf('</svg>')
  if (start < 0 || end < start) return null
  return src.slice(start, end + 6)
}

/** Câu trả lời bị cắt giữa chừng: có <svg mà không có </svg>. */
export function looksCut(text: string): boolean {
  return /<svg[\s>]/i.test(text) && !/<\/svg>/i.test(text)
}

/**
 * Làm sạch SVG trước khi hiện và lưu: bỏ script, foreignObject, khung nhúng, hoạt ảnh, thuộc tính sự kiện,
 * liên kết ra ngoài và @import. Ảnh chỉ hiện qua thẻ img nên mã không chạy được, nhưng file SVG anh tải về
 * có thể được mở bằng trình duyệt, nên vẫn làm sạch.
 */
export function sanitizeSvg(raw: string): string | null {
  let s = raw.slice(0, SVG_MAX)
  s = s
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .replace(/<!ENTITY[\s\S]*?>/gi, '')
  for (const tag of [
    'script',
    'foreignObject',
    'iframe',
    'object',
    'embed',
    'audio',
    'video',
    'canvas',
    'animate',
    'animateMotion',
    'animateTransform',
    'set',
    'a'
  ]) {
    if (tag === 'a') {
      s = s.replace(/<a\b[^>]*>/gi, '<g>').replace(/<\/a\s*>/gi, '</g>')
      continue
    }
    s = s.replace(new RegExp(`<${tag}\\b[\\s\\S]*?<\\/${tag}\\s*>`, 'gi'), '').replace(new RegExp(`<${tag}\\b[^>]*\\/?>`, 'gi'), '')
  }
  s = s.replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
  // href chỉ giữ liên kết trong bài (#id) hoặc ảnh nhúng sẵn dạng data:image (không phải svg).
  s = s.replace(/\s(xlink:href|href)\s*=\s*("([^"]*)"|'([^']*)')/gi, (m, _attr, _q, d1, d2) => {
    const v = String(d1 ?? d2 ?? '').trim()
    return v.startsWith('#') || /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(v) ? m : ''
  })
  s = s.replace(/@import[^;]*;?/gi, '')
  s = s.replace(/url\(\s*(['"]?)(?!#|data:font\/|data:application\/font|data:image\/(?:png|jpe?g|webp|gif))[^)]*\)/gi, 'none')
  s = s.replace(/javascript:/gi, '')
  if (!/^<svg[\s>]/i.test(s.trim()) || !/<\/svg>\s*$/i.test(s.trim())) return null
  s = s.trim()
  if (!/\sxmlns\s*=/.test(s.slice(0, s.indexOf('>')))) s = s.replace(/^<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"')
  return s
}

/** Kích thước bản vẽ đọc từ width, height hoặc viewBox; không có thì theo khổ đã chọn. */
export function svgSize(svg: string, fallback: DrawAspect): { w: number; h: number } {
  const head = svg.slice(0, svg.indexOf('>') + 1)
  const num = (name: string): number | null => {
    const m = new RegExp(`\\s${name}\\s*=\\s*["']\\s*([0-9.]+)\\s*(px)?\\s*["']`, 'i').exec(head)
    return m ? Number(m[1]) : null
  }
  let w = num('width')
  let h = num('height')
  const vb = /viewBox\s*=\s*["']\s*[-0-9.]+[\s,]+[-0-9.]+[\s,]+([0-9.]+)[\s,]+([0-9.]+)\s*["']/i.exec(head)
  if ((!w || !h) && vb) {
    w = Number(vb[1])
    h = Number(vb[2])
  }
  if (!w || !h || w > 8000 || h > 8000) return { w: DRAW_SIZES[fallback].w, h: DRAW_SIZES[fallback].h }
  return { w: Math.round(w), h: Math.round(h) }
}

const FONT_FORMAT: Record<FontEntry['format'], { mime: string; css: string }> = {
  ttf: { mime: 'font/ttf', css: 'truetype' },
  otf: { mime: 'font/otf', css: 'opentype' },
  woff: { mime: 'font/woff', css: 'woff' },
  woff2: { mime: 'font/woff2', css: 'woff2' }
}

/** Nhúng file font vào SVG (@font-face dạng data:) để ảnh vẽ ra đúng font quy định ở mọi máy. */
export function embedFonts(svg: string, fonts: readonly { family: string; format: FontEntry['format']; base64: string }[]): string {
  if (!fonts.length) return svg
  const css = fonts
    .map(
      (f) =>
        `@font-face{font-family:'${f.family.replace(/'/g, '')}';src:url(data:${FONT_FORMAT[f.format].mime};base64,${f.base64}) format('${FONT_FORMAT[f.format].css}');}`
    )
    .join('')
  const open = svg.indexOf('>') + 1
  return `${svg.slice(0, open)}<defs><style>${css}</style></defs>${svg.slice(open)}`
}

/** Tên ngắn cho bản vẽ, lấy từ khối chữ đầu tiên hoặc chủ đề. */
export function drawTitle(b: DrawBrief): string {
  const first = b.texts.split('\n').find((t) => t.trim())
  return (first || b.topic || 'Thiết kế vẽ bằng mã').trim().slice(0, 80)
}

export const DRAW_PNG_MAX = 25 * 1024 * 1024

/** Kiểm tra ảnh lưu vào Thư viện: phải là PNG thật, không quá 25 MB. */
export function cleanDrawSave(v: unknown): { png: Uint8Array; text: string; model: string; aspect: string } | null {
  const o = v !== null && typeof v === 'object' ? (v as Record<string, unknown>) : null
  const png = o?.['png']
  if (!(png instanceof Uint8Array) || png.length < 8 || png.length > DRAW_PNG_MAX) return null
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  if (!sig.every((b, i) => png[i] === b)) return null
  const text = typeof o!['text'] === 'string' ? o!['text'].trim() : ''
  if (!text) return null
  const model = typeof o!['model'] === 'string' && /^[A-Za-z0-9._:/@-]{0,120}$/.test(o!['model']) ? o!['model'] : ''
  const aspect = typeof o!['aspect'] === 'string' && /^[0-9A:]{1,6}$/.test(o!['aspect']) ? o!['aspect'] : ''
  return { png, text, model, aspect }
}
