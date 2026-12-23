// Viết tiểu thuyết, truyện dài (bản 1.2.2). Không phụ thuộc Electron hay React để chạy bài thử tự động.
//
// Cách giữ liền mạch cho truyện dài (AI không nhớ được cả cuốn trong một lần gọi):
// 1. Kinh thư: thể loại, giọng văn, thế giới, luật không được phá, chủ đề, nhân vật. Luôn gửi kèm.
// 2. Dàn ý: các hồi và dàn ý từng chương (các nhịp chính). Chương đang viết và chương kế tiếp được gửi kèm.
// 3. Sổ mạch truyện: tình trạng hiện tại của từng nhân vật, sự thật đã xác lập, tuyến truyện đang mở, mốc thời gian.
//    Sau mỗi chương, AI đọc chương vừa viết và cập nhật sổ này (bước "ghi nhớ").
// 4. Trí nhớ trượt: 3 chương gần nhất gửi tóm tắt đầy đủ, các chương xa hơn gửi một dòng, cộng nguyên văn
//    đoạn cuối chương liền trước để câu chữ nối liền.
// 5. Gói bối cảnh có trần độ dài: vượt trần thì bớt từ phần xa nhất trước, không bao giờ bớt kinh thư và dàn ý chương.

import { extractJson } from './promptTool'

export interface NovelCharacter {
  id: string
  name: string
  /** Vai trò: nhân vật chính, phản diện, phụ... */
  role: string
  /** Ngoại hình, tính cách, cách nói chuyện, quá khứ. */
  profile: string
  /** Hướng phát triển qua truyện. */
  arc: string
  /** Tình trạng hiện tại (AI cập nhật sau mỗi chương): ở đâu, biết gì, cảm xúc, quan hệ. */
  state: string
}

export interface NovelBible {
  title: string
  genre: string
  /** Ý tưởng, tiền đề của truyện. */
  premise: string
  audience: string
  pov: string
  /** Giọng văn, phong cách, nhịp kể. */
  style: string
  world: string
  /** Những điều không được mâu thuẫn (luật thế giới, sự thật cốt lõi). */
  rules: string
  themes: string
  /** Các hồi lớn của truyện. */
  arcs: string
  chapterWords: number
}

export interface ChapterPlan {
  id: string
  title: string
  /** Các nhịp chính của chương, mỗi dòng một nhịp. */
  beats: string
}

export interface ChapterDraft {
  text: string
  /** Tóm tắt 150 đến 250 chữ do AI viết ở bước ghi nhớ. */
  summary: string
  /** Tóm tắt một dòng. */
  oneLine: string
  /** Chương đã được ghi nhớ vào sổ mạch truyện kể từ lần sửa gần nhất. */
  remembered: boolean
  updatedAt: number
}

export interface StoryThread {
  id: string
  text: string
  open: boolean
  /** Chương mở tuyến này (số thứ tự). */
  since: number
}

export interface StoryLedger {
  facts: string[]
  threads: StoryThread[]
  timeline: string[]
}

export interface Novel {
  id: string
  createdAt: number
  updatedAt: number
  bible: NovelBible
  characters: NovelCharacter[]
  plans: ChapterPlan[]
  chapters: Record<string, ChapterDraft>
  ledger: StoryLedger
}

export interface NovelMeta {
  id: string
  title: string
  chapters: number
  written: number
  words: number
  updatedAt: number
}

export const NOVELS_MAX = 50
export const CHAPTERS_MAX = 300
export const CHARACTERS_MAX = 60
export const FACTS_MAX = 120
export const THREADS_MAX = 80
export const TIMELINE_MAX = 120
const TEXT_MAX = 200_000
const FIELD_MAX = 6000

/** Trần độ dài gói bối cảnh gửi model (ký tự), dưới trần 100 000 của app. */
export const CONTEXT_BUDGET = 70_000
/** Độ dài đoạn cuối chương trước gửi nguyên văn. */
export const TAIL_CHARS = 3000
/** Số chương gần nhất gửi tóm tắt đầy đủ. */
export const RECENT_FULL = 3

export function newNovelId(): string {
  return `truyen-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

export function newPartId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
}

export function isNovelId(v: unknown): v is string {
  return typeof v === 'string' && /^truyen-[a-z0-9-]{4,40}$/.test(v)
}

export function emptyBible(): NovelBible {
  return { title: '', genre: '', premise: '', audience: '', pov: 'Ngôi thứ ba', style: '', world: '', rules: '', themes: '', arcs: '', chapterWords: 2500 }
}

export function newNovel(title = ''): Novel {
  const now = Date.now()
  return {
    id: newNovelId(),
    createdAt: now,
    updatedAt: now,
    bible: { ...emptyBible(), title },
    characters: [],
    plans: [],
    chapters: {},
    ledger: { facts: [], threads: [], timeline: [] }
  }
}

/** Đếm chữ (từ) kiểu tiếng Việt: theo khoảng trắng. */
export function countWords(text: string): number {
  const t = text.trim()
  return t ? t.split(/\s+/).length : 0
}

export function novelTitle(n: Novel): string {
  return n.bible.title.trim() || 'Truyện chưa đặt tên'
}

export function novelMeta(n: Novel): NovelMeta {
  const drafts = n.plans.map((p) => n.chapters[p.id]).filter((c): c is ChapterDraft => !!c && !!c.text.trim())
  return {
    id: n.id,
    title: novelTitle(n),
    chapters: n.plans.length,
    written: drafts.length,
    words: drafts.reduce((s, c) => s + countWords(c.text), 0),
    updatedAt: n.updatedAt
  }
}

// ---------- Đọc dữ liệu lưu, bỏ giá trị hỏng ----------

function obj(v: unknown): Record<string, unknown> | null {
  return v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null
}

function s(v: unknown, max = FIELD_MAX): string {
  return typeof v === 'string' ? v.slice(0, max) : ''
}

function list(v: unknown, maxItems: number, max = 600): string[] {
  return (Array.isArray(v) ? v : [])
    .map((x) => (typeof x === 'string' ? x.trim().slice(0, max) : ''))
    .filter(Boolean)
    .slice(0, maxItems)
}

function partId(v: unknown, prefix: string): string {
  return typeof v === 'string' && /^[a-z]{2,4}-[a-z0-9]{4,30}$/.test(v) ? v : newPartId(prefix)
}

export function parseNovel(data: unknown): Novel | null {
  const o = obj(data)
  if (!o || !isNovelId(o['id'])) return null
  const b = obj(o['bible']) ?? {}
  const base = emptyBible()
  const words =
    typeof b['chapterWords'] === 'number' && b['chapterWords'] >= 300 && b['chapterWords'] <= 12000 ? Math.round(b['chapterWords']) : base.chapterWords
  const bible: NovelBible = {
    title: s(b['title'], 200),
    genre: s(b['genre'], 300),
    premise: s(b['premise']),
    audience: s(b['audience'], 300),
    pov: s(b['pov'], 200) || base.pov,
    style: s(b['style']),
    world: s(b['world']),
    rules: s(b['rules']),
    themes: s(b['themes'], 2000),
    arcs: s(b['arcs'], 12000),
    chapterWords: words
  }
  const characters: NovelCharacter[] = []
  for (const c of (Array.isArray(o['characters']) ? o['characters'] : []).slice(0, CHARACTERS_MAX)) {
    const x = obj(c)
    if (!x) continue
    const name = s(x['name'], 120).trim()
    if (!name) continue
    characters.push({ id: partId(x['id'], 'nv'), name, role: s(x['role'], 200), profile: s(x['profile']), arc: s(x['arc'], 2000), state: s(x['state'], 2000) })
  }
  const plans: ChapterPlan[] = []
  for (const p of (Array.isArray(o['plans']) ? o['plans'] : []).slice(0, CHAPTERS_MAX)) {
    const x = obj(p)
    if (!x) continue
    const id = partId(x['id'], 'ch')
    if (plans.some((q) => q.id === id)) continue
    plans.push({ id, title: s(x['title'], 200), beats: s(x['beats']) })
  }
  const chapters: Record<string, ChapterDraft> = {}
  const rawCh = obj(o['chapters']) ?? {}
  for (const p of plans) {
    const x = obj(rawCh[p.id])
    if (!x) continue
    chapters[p.id] = {
      text: s(x['text'], TEXT_MAX),
      summary: s(x['summary'], 4000),
      oneLine: s(x['oneLine'], 400),
      remembered: x['remembered'] === true,
      updatedAt: typeof x['updatedAt'] === 'number' ? x['updatedAt'] : 0
    }
  }
  const l = obj(o['ledger']) ?? {}
  const threads: StoryThread[] = []
  for (const t of (Array.isArray(l['threads']) ? l['threads'] : []).slice(0, THREADS_MAX)) {
    const x = obj(t)
    const text = s(x?.['text'], 600).trim()
    if (!x || !text) continue
    threads.push({ id: partId(x['id'], 'mt'), text, open: x['open'] !== false, since: typeof x['since'] === 'number' ? x['since'] : 0 })
  }
  return {
    id: o['id'],
    createdAt: typeof o['createdAt'] === 'number' ? o['createdAt'] : Date.now(),
    updatedAt: typeof o['updatedAt'] === 'number' ? o['updatedAt'] : Date.now(),
    bible,
    characters,
    plans,
    chapters,
    ledger: { facts: list(l['facts'], FACTS_MAX), threads, timeline: list(l['timeline'], TIMELINE_MAX) }
  }
}

// ---------- Câu lệnh gửi model ----------

export const NOVEL_SYSTEM = `Bạn là tiểu thuyết gia chuyên nghiệp viết tiếng Việt, cùng tác giả viết một truyện dài nhiều chương.
Nguyên tắc:
- Văn xuôi tiếng Việt tự nhiên, giàu hình ảnh, đúng chính tả và dấu. Thoại dùng dấu gạch đầu dòng kiểu tiểu thuyết Việt Nam hoặc ngoặc kép, nhất quán cả truyện.
- Giữ đúng kinh thư: tên riêng, ngoại hình, tính cách, cách xưng hô, luật thế giới, mốc thời gian. Không tự đổi những điều đã xác lập trong sổ mạch truyện.
- Mỗi chương bám dàn ý của chương đó, đủ các nhịp, theo thứ tự; được thêm chi tiết, cảnh chuyển, nội tâm để chương sống động, nhưng không viết sang sự kiện của chương sau.
- Nối liền với đoạn cuối chương trước: không kể lại, không lặp câu, không mở đầu bằng tóm tắt.
- Show, don't tell: để hành động, thoại và chi tiết nói thay cho lời giải thích.
- Không viết lời bình, ghi chú, tiêu đề phụ hay lời chào ngoài nội dung được yêu cầu.`

function block(title: string, body: string): string {
  return body.trim() ? `[${title}]\n${body.trim()}` : ''
}

function bibleBlock(n: Novel): string {
  const b = n.bible
  return [
    `Tên truyện: ${novelTitle(n)}`,
    b.genre && `Thể loại: ${b.genre}`,
    b.audience && `Độc giả: ${b.audience}`,
    `Ngôi kể: ${b.pov || 'ngôi thứ ba'}`,
    b.style && `Giọng văn, phong cách: ${b.style}`,
    b.premise && `Tiền đề: ${b.premise}`,
    b.world && `Thế giới, bối cảnh: ${b.world}`,
    b.rules && `Luật và sự thật không được phá: ${b.rules}`,
    b.themes && `Chủ đề: ${b.themes}`
  ]
    .filter(Boolean)
    .join('\n')
}

function charactersBlock(n: Novel, withState = true): string {
  return n.characters
    .map((c) =>
      [
        `- ${c.name}${c.role ? ` (${c.role})` : ''}: ${c.profile}`.trim(),
        c.arc && `  Hướng phát triển: ${c.arc}`,
        withState && c.state && `  Tình trạng hiện tại: ${c.state}`
      ]
        .filter(Boolean)
        .join('\n')
    )
    .join('\n')
}

function ledgerBlock(n: Novel): string {
  const l = n.ledger
  const open = l.threads.filter((t) => t.open)
  return [
    l.facts.length ? `Sự thật đã xác lập:\n${l.facts.map((f) => `- ${f}`).join('\n')}` : '',
    open.length ? `Tuyến truyện đang mở (chưa giải quyết):\n${open.map((t) => `- ${t.text}`).join('\n')}` : '',
    l.timeline.length ? `Mốc thời gian:\n${l.timeline.map((t) => `- ${t}`).join('\n')}` : ''
  ]
    .filter(Boolean)
    .join('\n\n')
}

/** Đoạn cuối của một chương, cắt ở đầu đoạn văn gần nhất để không bắt đầu giữa câu. */
export function chapterTail(text: string, max = TAIL_CHARS): string {
  const t = text.trim()
  if (t.length <= max) return t
  const cut = t.slice(t.length - max)
  const para = cut.indexOf('\n')
  return para >= 0 && para < max / 2 ? cut.slice(para + 1).trim() : `...${cut.trim()}`
}

/** Phần nhớ các chương trước: chương xa một dòng, 3 chương gần nhất tóm tắt đầy đủ. */
function memoryBlock(n: Novel, index: number, fullCount: number, farLimit: number): string {
  const lines: string[] = []
  const start = Math.max(0, index - farLimit - fullCount)
  if (start > 0) lines.push(`(Chương 1 đến ${start}: xem sổ mạch truyện và mốc thời gian.)`)
  for (let i = start; i < index; i++) {
    const p = n.plans[i]!
    const d = n.chapters[p.id]
    const name = `Chương ${i + 1}${p.title ? `: ${p.title}` : ''}`
    const near = i >= index - fullCount
    const body = near ? d?.summary || d?.oneLine || p.beats : d?.oneLine || d?.summary.split(/(?<=[.!?])\s/)[0] || p.beats.split('\n')[0] || ''
    lines.push(`${name}\n${body.trim() || '(chưa có tóm tắt)'}`)
  }
  return lines.join('\n\n')
}

export interface ChapterRequestOptions {
  /** Ghi chú thêm của tác giả cho lần viết này. */
  notes?: string
  budget?: number
}

/**
 * Gói bối cảnh để viết chương thứ index (đếm từ 0). Bớt dần phần nhớ xa nếu vượt trần;
 * kinh thư, dàn ý chương và đoạn cuối chương trước luôn giữ.
 */
export function buildChapterContext(n: Novel, index: number, opts: ChapterRequestOptions = {}): string {
  const budget = opts.budget ?? CONTEXT_BUDGET
  const plan = n.plans[index]
  if (!plan) return ''
  const prev = index > 0 ? n.chapters[n.plans[index - 1]!.id] : undefined
  const next = n.plans[index + 1]
  const fixed = (memory: string, chars: string, ledger: string): string =>
    [
      block('KINH THƯ', bibleBlock(n)),
      block('NHÂN VẬT', chars),
      block('CÁC HỒI CỦA TRUYỆN', n.bible.arcs),
      block('SỔ MẠCH TRUYỆN', ledger),
      block('NHỮNG CHƯƠNG TRƯỚC', memory),
      block('ĐOẠN CUỐI CHƯƠNG TRƯỚC (nguyên văn, viết nối tiếp từ đây)', prev?.text ? chapterTail(prev.text) : ''),
      block(`DÀN Ý CHƯƠNG ${index + 1}${plan.title ? `: ${plan.title}` : ''}`, plan.beats || '(chưa có dàn ý, tự triển khai hợp lý theo mạch truyện)'),
      next
        ? block(`CHƯƠNG SAU (chỉ để biết hướng đi, KHÔNG viết sang)`, `${next.title ? `${next.title}: ` : ''}${next.beats.split('\n').slice(0, 3).join(' ')}`)
        : ''
    ]
      .filter(Boolean)
      .join('\n\n')
  let farLimit = 400
  let fullCount = RECENT_FULL
  let withState = true
  let ledger = ledgerBlock(n)
  let text = fixed(memoryBlock(n, index, fullCount, farLimit), charactersBlock(n, withState), ledger)
  // Vượt trần: bớt chương xa, rồi bớt tóm tắt gần, rồi rút gọn sổ mạch truyện.
  while (text.length > budget && farLimit > 0) {
    farLimit = Math.floor(farLimit / 2)
    text = fixed(memoryBlock(n, index, fullCount, farLimit), charactersBlock(n, withState), ledger)
  }
  while (text.length > budget && fullCount > 1) {
    fullCount--
    text = fixed(memoryBlock(n, index, fullCount, 0), charactersBlock(n, withState), ledger)
  }
  if (text.length > budget) {
    const l = n.ledger
    ledger = ledgerBlock({ ...n, ledger: { facts: l.facts.slice(-40), threads: l.threads.filter((t) => t.open).slice(-30), timeline: l.timeline.slice(-20) } })
    text = fixed(memoryBlock(n, index, fullCount, 0), charactersBlock(n, withState), ledger)
  }
  return text
}

export function buildChapterRequest(n: Novel, index: number, opts: ChapterRequestOptions = {}): string {
  const plan = n.plans[index]!
  return [
    buildChapterContext(n, index, opts),
    `[YÊU CẦU]
Viết trọn Chương ${index + 1}${plan.title ? `: ${plan.title}` : ''}, khoảng ${n.bible.chapterWords} chữ.
Dòng đầu tiên là tiêu đề dạng: # Chương ${index + 1}: <tên chương>. Sau đó là văn xuôi của chương, không thêm gì khác.${
      opts.notes?.trim() ? `\nGhi chú của tác giả cho chương này: ${opts.notes.trim()}` : ''
    }`
  ].join('\n\n')
}

/** Câu trả lời bị cắt vì chạm trần: xin viết tiếp đúng chỗ dừng. */
export function buildContinueRequest(n: Novel, index: number, written: string): string {
  return [
    buildChapterContext(n, index, { budget: CONTEXT_BUDGET - 8000 }),
    block('PHẦN CHƯƠNG NÀY ĐÃ VIẾT (đoạn cuối, nguyên văn)', chapterTail(written, 4000)),
    `[YÊU CẦU]
Viết tiếp Chương ${index + 1} từ đúng chỗ đang dừng, nối liền câu chữ, không lặp lại phần đã viết, không viết lại tiêu đề. Hoàn thành các nhịp còn lại của dàn ý rồi kết chương.`
  ].join('\n\n')
}

/** Sửa chương theo yêu cầu: gửi bối cảnh và toàn văn chương hiện tại. */
export function buildReviseRequest(n: Novel, index: number, current: string, instruction: string): string {
  return [
    buildChapterContext(n, index, { budget: CONTEXT_BUDGET - Math.min(40_000, current.length) }),
    block(`CHƯƠNG ${index + 1} HIỆN TẠI`, current),
    `[YÊU CẦU]
Sửa chương trên theo yêu cầu sau: ${instruction.trim()}
Giữ nguyên những phần không được yêu cầu sửa và giữ liền mạch với kinh thư, sổ mạch truyện. Trả về TOÀN VĂN chương đã sửa, dòng đầu là tiêu đề # Chương ${index + 1}: <tên>, không giải thích.`
  ].join('\n\n')
}

/** Tách tiêu đề "# Chương n: tên" khỏi phần văn. */
export function splitChapterTitle(text: string): { title: string; body: string } {
  const m = /^\s*#{1,3}\s*(?:Chương\s+\d+\s*[:.\-–]?\s*)?(.*)\n/i.exec(text)
  if (!m) return { title: '', body: text.trim() }
  return {
    title: (m[1] ?? '')
      .replace(/[*_`#]/g, '')
      .trim()
      .slice(0, 200),
    body: text.slice(m[0].length).trim()
  }
}

// ---------- Ghi nhớ: cập nhật sổ mạch truyện sau mỗi chương ----------

export const MEMORY_SYSTEM = `Bạn là biên tập viên giữ mạch truyện cho một tiểu thuyết dài. Bạn đọc chương mới và cập nhật sổ ghi nhớ.
Chỉ ghi điều có trong chương, không suy diễn. Viết tiếng Việt ngắn gọn.
Trả lời DUY NHẤT một khối JSON, không bọc Markdown, đúng khuôn:
{"summary": "tóm tắt chương 150 đến 250 chữ: diễn biến chính, ai làm gì, kết thúc ở đâu",
 "one_line": "tóm tắt một câu",
 "characters": [{"name": "tên đúng như trong danh sách hoặc nhân vật mới", "state": "tình trạng sau chương này: ở đâu, biết gì, cảm xúc, quan hệ, thương tích, đồ vật mang theo", "new": false, "role": "chỉ ghi khi là nhân vật mới", "profile": "chỉ ghi khi là nhân vật mới"}],
 "facts": ["sự thật mới được xác lập, sau này không được mâu thuẫn"],
 "threads_opened": ["tuyến truyện, câu hỏi, bí ẩn, lời hứa mới mở"],
 "threads_closed": ["nguyên văn tuyến đang mở đã được giải quyết trong chương này"],
 "timeline": ["mốc thời gian của chương: ngày, mùa, bao lâu sau chương trước"]}`

export function buildMemoryRequest(n: Novel, index: number, text: string): string {
  return [
    block('NHÂN VẬT ĐÃ CÓ', n.characters.map((c) => `- ${c.name}${c.state ? `: ${c.state}` : ''}`).join('\n')),
    block(
      'TUYẾN TRUYỆN ĐANG MỞ',
      n.ledger.threads
        .filter((t) => t.open)
        .map((t) => `- ${t.text}`)
        .join('\n')
    ),
    block(
      'SỰ THẬT ĐÃ XÁC LẬP (để tránh ghi trùng)',
      n.ledger.facts
        .slice(-60)
        .map((f) => `- ${f}`)
        .join('\n')
    ),
    block(`CHƯƠNG ${index + 1} VỪA VIẾT`, text.slice(0, 80_000)),
    '[YÊU CẦU]\nCập nhật sổ ghi nhớ theo chương này, trả về khối JSON đúng khuôn.'
  ]
    .filter(Boolean)
    .join('\n\n')
}

export interface MemoryUpdate {
  summary: string
  oneLine: string
  characters: { name: string; state: string; isNew: boolean; role: string; profile: string }[]
  facts: string[]
  opened: string[]
  closed: string[]
  timeline: string[]
}

export function parseMemory(text: string): MemoryUpdate | null {
  const o = obj(extractJson(text))
  if (!o) return null
  const summary = s(o['summary'], 4000).trim()
  if (!summary) return null
  const characters = (Array.isArray(o['characters']) ? o['characters'] : [])
    .map((c) => obj(c))
    .filter((c): c is Record<string, unknown> => !!c && typeof c['name'] === 'string' && !!c['name'].trim())
    .slice(0, 40)
    .map((c) => ({
      name: s(c['name'], 120).trim(),
      state: s(c['state'], 2000).trim(),
      isNew: c['new'] === true,
      role: s(c['role'], 200).trim(),
      profile: s(c['profile'], 2000).trim()
    }))
  return {
    summary,
    oneLine: s(o['one_line'], 400).trim() || summary.split(/(?<=[.!?])\s/)[0]!.slice(0, 400),
    characters,
    facts: list(o['facts'], 30),
    opened: list(o['threads_opened'], 20),
    closed: list(o['threads_closed'], 20),
    timeline: list(o['timeline'], 10)
  }
}

function norm(t: string): string {
  return t
    .toLowerCase()
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

/** Gộp kết quả ghi nhớ vào truyện: tóm tắt chương, tình trạng nhân vật, sự thật, tuyến truyện, mốc thời gian. */
export function applyMemory(n: Novel, planId: string, m: MemoryUpdate): Novel {
  const index = n.plans.findIndex((p) => p.id === planId)
  const draft = n.chapters[planId]
  if (index < 0 || !draft) return n
  const characters = n.characters.map((c) => ({ ...c }))
  // Ghi nhớ lại một chương cũ (đã có chương sau được ghi nhớ) thì không ghi đè tình trạng hiện tại của nhân vật.
  const isLatest = !n.plans.slice(index + 1).some((p) => n.chapters[p.id]?.remembered)
  for (const u of m.characters) {
    const found = characters.find((c) => norm(c.name) === norm(u.name))
    if (found) {
      if (u.state && isLatest) found.state = u.state
    } else if (characters.length < CHARACTERS_MAX && (u.isNew || u.profile)) {
      characters.push({ id: newPartId('nv'), name: u.name, role: u.role, profile: u.profile, arc: '', state: u.state })
    }
  }
  const facts = [...n.ledger.facts]
  for (const f of m.facts) if (!facts.some((x) => norm(x) === norm(f))) facts.push(f)
  const closedSet = m.closed.map(norm)
  const threads = n.ledger.threads.map((t) =>
    t.open && closedSet.some((c) => c && (norm(t.text) === c || norm(t.text).includes(c) || c.includes(norm(t.text)))) ? { ...t, open: false } : t
  )
  for (const t of m.opened) if (!threads.some((x) => norm(x.text) === norm(t))) threads.push({ id: newPartId('mt'), text: t, open: true, since: index + 1 })
  // Mốc thời gian của chương này thay cho mốc cũ của chính nó (khi viết lại hoặc ghi nhớ lại), giữ thứ tự theo chương.
  const tag = `Chương ${index + 1}: `
  const chNo = (t: string): number => Number(/^Chương (\d+): /.exec(t)?.[1] ?? 0)
  const timeline = [...n.ledger.timeline.filter((t) => !t.startsWith(tag)), ...m.timeline.map((t) => `${tag}${t}`)].sort((a, b) => chNo(a) - chNo(b))
  return {
    ...n,
    updatedAt: Date.now(),
    characters,
    chapters: { ...n.chapters, [planId]: { ...draft, summary: m.summary, oneLine: m.oneLine, remembered: true } },
    ledger: {
      facts: facts.slice(-FACTS_MAX),
      threads: threads
        .filter((t) => t.open)
        .concat(threads.filter((t) => !t.open).slice(-30))
        .slice(-THREADS_MAX),
      timeline: timeline.slice(-TIMELINE_MAX)
    }
  }
}

// ---------- Dựng kinh thư và dàn ý bằng AI ----------

export const BIBLE_SYSTEM = `Bạn là nhà phát triển truyện (story developer) cho tiểu thuyết tiếng Việt.
Từ ý tưởng của tác giả, dựng kinh thư truyện chặt chẽ, có xung đột rõ, nhân vật có động cơ và hướng phát triển.
Trả lời DUY NHẤT một khối JSON, không bọc Markdown, đúng khuôn:
{"title": "tên truyện", "genre": "thể loại", "premise": "tiền đề 3 đến 5 câu", "audience": "độc giả",
 "pov": "ngôi kể", "style": "giọng văn, nhịp kể, cách thoại", "world": "thế giới, bối cảnh, thời đại",
 "rules": "luật thế giới và sự thật cốt lõi không được phá, mỗi ý một dòng", "themes": "chủ đề",
 "arcs": "các hồi lớn, mỗi hồi một đoạn: Hồi 1 ..., Hồi 2 ..., Hồi 3 ...",
 "characters": [{"name": "", "role": "", "profile": "ngoại hình, tính cách, cách nói, quá khứ, động cơ", "arc": "hướng phát triển"}]}`

export function buildBibleRequest(idea: string, b: NovelBible): string {
  return [
    `Ý tưởng của tác giả:\n${idea.trim() || b.premise.trim()}`,
    b.genre && `Thể loại mong muốn: ${b.genre}`,
    b.audience && `Độc giả: ${b.audience}`,
    b.style && `Giọng văn mong muốn: ${b.style}`,
    b.pov && `Ngôi kể: ${b.pov}`,
    'Giữ những gì tác giả đã ghi; phần còn trống thì tự đề xuất. Tên nhân vật hợp bối cảnh.'
  ]
    .filter(Boolean)
    .join('\n')
}

export interface BibleDraft {
  bible: Partial<NovelBible>
  characters: Omit<NovelCharacter, 'id' | 'state'>[]
}

export function parseBible(text: string): BibleDraft | null {
  const o = obj(extractJson(text))
  if (!o) return null
  const keys = ['title', 'genre', 'premise', 'audience', 'pov', 'style', 'world', 'rules', 'themes', 'arcs'] as const
  const bible: Partial<NovelBible> = {}
  for (const k of keys) {
    const v = o[k]
    const t = Array.isArray(v) ? list(v, 30).join('\n') : s(v, 12000).trim()
    if (t) bible[k] = t
  }
  const characters = (Array.isArray(o['characters']) ? o['characters'] : [])
    .map((c) => obj(c))
    .filter((c): c is Record<string, unknown> => !!c && typeof c['name'] === 'string' && !!c['name'].trim())
    .slice(0, 20)
    .map((c) => ({ name: s(c['name'], 120).trim(), role: s(c['role'], 200).trim(), profile: s(c['profile']).trim(), arc: s(c['arc'], 2000).trim() }))
  if (!bible.premise && !bible.arcs && !characters.length) return null
  return { bible, characters }
}

export const OUTLINE_SYSTEM = `Bạn là nhà phát triển truyện cho tiểu thuyết tiếng Việt. Bạn lập dàn ý chương cho truyện dài.
Mỗi chương có mục tiêu rõ, có xung đột hoặc thay đổi, kết chương có lực kéo sang chương sau. Nhịp truyện tăng dần theo các hồi.
Trả lời DUY NHẤT một khối JSON, không bọc Markdown, đúng khuôn:
{"chapters": [{"title": "tên chương", "beats": ["nhịp 1", "nhịp 2", "nhịp 3", "móc cuối chương"]}]}`

export function buildOutlineRequest(n: Novel, count: number, extra = ''): string {
  const from = n.plans.length
  const existing = n.plans
    .slice(-12)
    .map((p, i) => `Chương ${from - Math.min(12, from) + i + 1}: ${p.title} | ${p.beats.split('\n').join(' / ')}`)
    .join('\n')
  return [
    block('KINH THƯ', bibleBlock(n)),
    block('NHÂN VẬT', charactersBlock(n, false)),
    block('CÁC HỒI CỦA TRUYỆN', n.bible.arcs),
    block('SỔ MẠCH TRUYỆN', ledgerBlock(n)),
    existing ? block(`DÀN Ý ĐÃ CÓ (${from} chương, đây là các chương cuối)`, existing) : '',
    `[YÊU CẦU]\nLập dàn ý cho ${count} chương tiếp theo, đánh số từ Chương ${from + 1}. Mỗi chương 3 đến 6 nhịp.${extra.trim() ? `\nGhi chú của tác giả: ${extra.trim()}` : ''}`
  ]
    .filter(Boolean)
    .join('\n\n')
}

export function parseOutline(text: string): ChapterPlan[] {
  const data = extractJson(text)
  const o = obj(data)
  const raw = o ? o['chapters'] : Array.isArray(data) ? data : undefined
  return (Array.isArray(raw) ? raw : [])
    .map((c) => obj(c))
    .filter((c): c is Record<string, unknown> => !!c)
    .slice(0, 60)
    .map((c) => ({
      id: newPartId('ch'),
      title: s(c['title'], 200).trim(),
      beats: Array.isArray(c['beats']) ? list(c['beats'], 12).join('\n') : s(c['beats']).trim()
    }))
    .filter((p) => p.title || p.beats)
}

// ---------- Soát liền mạch ----------

export const CHECK_SYSTEM = `Bạn là biên tập viên soát lỗi liền mạch cho tiểu thuyết dài.
Đối chiếu chương với kinh thư, nhân vật, sổ mạch truyện và tóm tắt các chương trước. Tìm: mâu thuẫn sự thật, sai tên hay xưng hô,
sai tính cách, sai mốc thời gian, nhân vật xuất hiện ở nơi không thể, quên tuyến truyện, lặp ý, lệch dàn ý, lệch giọng văn.
Chỉ nêu lỗi có thật, có dẫn chứng. Trả lời DUY NHẤT một khối JSON, không bọc Markdown:
{"issues": [{"quote": "câu trích nguyên văn trong chương", "problem": "lỗi gì, mâu thuẫn với điều nào", "fix": "cách sửa"}], "verdict": "nhận xét chung 1 đến 2 câu"}`

export function buildCheckRequest(n: Novel, index: number, text: string): string {
  return [
    buildChapterContext(n, index, { budget: CONTEXT_BUDGET - Math.min(40_000, text.length) }),
    block(`CHƯƠNG ${index + 1} CẦN SOÁT`, text),
    '[YÊU CẦU]\nSoát liền mạch chương trên, trả về khối JSON đúng khuôn.'
  ].join('\n\n')
}

export interface ContinuityIssue {
  quote: string
  problem: string
  fix: string
}

export function parseCheck(text: string): { issues: ContinuityIssue[]; verdict: string } | null {
  const o = obj(extractJson(text))
  if (!o) return null
  const issues = (Array.isArray(o['issues']) ? o['issues'] : [])
    .map((x) => obj(x))
    .filter((x): x is Record<string, unknown> => !!x)
    .slice(0, 30)
    .map((x) => ({ quote: s(x['quote'], 600).trim(), problem: s(x['problem'], 800).trim(), fix: s(x['fix'], 800).trim() }))
    .filter((x) => x.problem)
  return { issues, verdict: s(o['verdict'], 600).trim() }
}

// ---------- Xuất ----------

/** Toàn bộ truyện dạng Markdown: tên truyện, rồi từng chương đã viết. */
export function novelToMarkdown(n: Novel): string {
  const parts = [`# ${novelTitle(n)}`]
  n.plans.forEach((p, i) => {
    const d = n.chapters[p.id]
    if (!d?.text.trim()) return
    const { title, body } = splitChapterTitle(d.text)
    parts.push(`## Chương ${i + 1}${title || p.title ? `: ${title || p.title}` : ''}`, body)
  })
  return parts.join('\n\n')
}
