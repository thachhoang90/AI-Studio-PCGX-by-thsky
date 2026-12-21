// Viết kịch bản bằng API (giai đoạn 2): câu lệnh gửi model, cách sửa qua trò chuyện,
// và cách tách kịch bản thành đoạn để xuất .docx. Không phụ thuộc Electron hay React.

export type ScriptKind = 'video-ngan' | 'youtube-dai' | 'quang-cao' | 'tu-do'

export const SCRIPT_KINDS: readonly { id: ScriptKind; label: string; lengthUnit: 'giây' | 'phút'; defaultLength: string }[] = [
  { id: 'video-ngan', label: 'Video ngắn (Shorts, Reels, TikTok)', lengthUnit: 'giây', defaultLength: '60' },
  { id: 'youtube-dai', label: 'Video YouTube dài', lengthUnit: 'phút', defaultLength: '8' },
  { id: 'quang-cao', label: 'Video giới thiệu, quảng bá', lengthUnit: 'giây', defaultLength: '45' },
  { id: 'tu-do', label: 'Tự do (theo ghi chú)', lengthUnit: 'phút', defaultLength: '3' }
]

export function isScriptKind(v: unknown): v is ScriptKind {
  return typeof v === 'string' && SCRIPT_KINDS.some((k) => k.id === v)
}

export interface ScriptBrief {
  kind: ScriptKind
  topic: string
  length: string
  audience: string
  tone: string
  notes: string
}

export function emptyBrief(): ScriptBrief {
  return { kind: 'video-ngan', topic: '', length: '', audience: '', tone: '', notes: '' }
}

export const SCRIPT_SYSTEM = `Bạn là biên kịch video chuyên nghiệp, viết tiếng Việt tự nhiên, câu ngắn, dễ đọc thành tiếng.
Không bịa số liệu, ngày tháng, trích dẫn hay tên người; chỗ cần số liệu thật thì ghi [CẦN KIỂM CHỨNG].
Trình bày bằng Markdown đơn giản, đúng khuôn sau, không thêm lời chào hay giải thích ngoài kịch bản:
# <Tên kịch bản>
Một dòng tóm tắt ý chính và người xem.
## Cảnh 1 (<mốc thời gian, ví dụ 0:00 - 0:05>)
- Hình: <mô tả hình ảnh, cảnh quay>
- Lời: <lời thoại hoặc lời dẫn>
- Chữ trên màn hình: <nếu có>
(các cảnh tiếp theo cùng khuôn)
## Gợi ý tiêu đề
- 3 tiêu đề
## Gợi ý ảnh bìa
- 3 dòng chữ ngắn cho ảnh bìa`

const KIND_GUIDE: Record<ScriptKind, string> = {
  'video-ngan': 'Video dọc. Câu đầu phải giữ chân người xem trong 3 giây. Kết bằng lời kêu gọi ngắn, tự nhiên.',
  'youtube-dai': 'Video ngang. Có phần mở, các ý chính theo thứ tự hợp lý, phần kết. Mỗi phần chia thành vài cảnh.',
  'quang-cao': 'Giới thiệu rõ lợi ích cho người xem, không phóng đại, không hứa hẹn quá mức. Kết bằng lời kêu gọi cụ thể.',
  'tu-do': 'Làm theo ghi chú của người dùng.'
}

/** Ghép yêu cầu viết kịch bản từ các ô anh điền. */
export function buildScriptPrompt(b: ScriptBrief): string {
  const kind = SCRIPT_KINDS.find((k) => k.id === b.kind) ?? SCRIPT_KINDS[0]!
  const length = b.length.trim() || kind.defaultLength
  const lines = [
    `Viết kịch bản: ${kind.label}.`,
    `Chủ đề: ${b.topic.trim()}`,
    `Độ dài: khoảng ${length} ${kind.lengthUnit}. Tổng thời lượng các cảnh phải khớp độ dài này.`,
    b.audience.trim() ? `Người xem: ${b.audience.trim()}` : '',
    b.tone.trim() ? `Giọng văn: ${b.tone.trim()}` : '',
    b.notes.trim() ? `Ghi chú thêm: ${b.notes.trim()}` : '',
    KIND_GUIDE[kind.id]
  ]
  return lines.filter(Boolean).join('\n')
}

/** Yêu cầu sửa gửi kèm bản hiện tại, để model trả về bản đầy đủ đã sửa. */
export function buildEditPrompt(instruction: string): string {
  return `Sửa kịch bản ở trên theo yêu cầu sau: ${instruction.trim()}
Giữ nguyên những phần không được yêu cầu sửa. Trả về TOÀN BỘ kịch bản đã sửa theo đúng khuôn cũ, không giải thích thêm.`
}

/** Lấy tên kịch bản từ dòng # đầu tiên, hoặc từ chủ đề. */
export function scriptTitle(text: string, fallback = ''): string {
  const m = /^#\s+(.+)$/m.exec(text)
  const t = (m?.[1] ?? fallback).replace(/[*_`]/g, '').trim()
  return (t || 'Kịch bản chưa đặt tên').slice(0, 120)
}

// ---------- Tách kịch bản thành đoạn để xuất file ----------

export interface TextRun {
  text: string
  bold?: boolean
  italic?: boolean
}

export type ScriptBlock =
  | { type: 'title'; runs: TextRun[] }
  | { type: 'heading'; runs: TextRun[] }
  | { type: 'subheading'; runs: TextRun[] }
  | { type: 'bullet'; runs: TextRun[] }
  | { type: 'paragraph'; runs: TextRun[] }

/** Đọc **đậm** và *nghiêng* trong một dòng. */
export function parseInline(line: string): TextRun[] {
  const runs: TextRun[] = []
  const re = /(\*\*([^*]+)\*\*|\*([^*]+)\*)/g
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(line))) {
    if (m.index > last) runs.push({ text: line.slice(last, m.index) })
    if (m[2] !== undefined) runs.push({ text: m[2], bold: true })
    else if (m[3] !== undefined) runs.push({ text: m[3], italic: true })
    last = m.index + m[0].length
  }
  if (last < line.length) runs.push({ text: line.slice(last) })
  return runs.filter((r) => r.text.length > 0)
}

export function scriptToBlocks(text: string): ScriptBlock[] {
  const blocks: ScriptBlock[] = []
  for (const raw of text.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trimEnd()
    if (!line.trim() || /^```/.test(line.trim()) || /^-{3,}$/.test(line.trim())) continue
    let m: RegExpExecArray | null
    if ((m = /^#\s+(.*)$/.exec(line))) blocks.push({ type: 'title', runs: parseInline(m[1]!) })
    else if ((m = /^##\s+(.*)$/.exec(line))) blocks.push({ type: 'heading', runs: parseInline(m[1]!) })
    else if ((m = /^#{3,6}\s+(.*)$/.exec(line))) blocks.push({ type: 'subheading', runs: parseInline(m[1]!) })
    else if ((m = /^\s*(?:[-*+]|\d+[.)])\s+(.*)$/.exec(line))) blocks.push({ type: 'bullet', runs: parseInline(m[1]!) })
    else blocks.push({ type: 'paragraph', runs: parseInline(line.trim()) })
  }
  return blocks
}

/** Đếm chữ và ước thời gian đọc (khoảng 150 chữ một phút với giọng đọc tiếng Việt vừa phải). */
export function wordStats(text: string): { words: number; minutes: number } {
  const words = text.replace(/^#+\s.*$/gm, '').split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length
  return { words, minutes: Math.round((words / 150) * 10) / 10 }
}
