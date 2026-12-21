// Trợ lý code (giai đoạn 4): câu lệnh gửi model, cách đọc câu trả lời có thẻ,
// kiểm tra đường dẫn file, ghép trang để xem trước, so sánh thay đổi. Không phụ thuộc Electron hay React.

import type { ChatMessage } from './ai'

export const CODE_SYSTEM = `Bạn là trợ lý lập trình cho một người KHÔNG biết lập trình. Bạn chủ động chọn cách làm, tự viết toàn bộ file, giải thích bằng tiếng Việt đời thường, không dùng thuật ngữ khó.

Mặc định làm trang web hoặc công cụ nhỏ chạy trong trình duyệt: HTML, CSS, JavaScript thuần, không cần cài đặt, không dùng công cụ dựng, hạn chế thư viện ngoài (nếu cần thì dùng một liên kết CDN phổ biến). File chính tên index.html. Giao diện của trang viết bằng tiếng Việt có dấu, dùng tốt trên điện thoại.
Chỉ khi người dùng nói rõ cần Google Sheets thì viết Google Apps Script (file .gs) kèm hướng dẫn dán vào; chỉ khi cần xử lý file trên máy thì viết Python (file .py) kèm hướng dẫn chạy. App không chạy lệnh trên máy giúp người dùng.

Không bao giờ ghi khóa API, mật khẩu hay token vào code. Trang cần khóa thì để ô cho người dùng tự nhập. Không viết code gây hại, theo dõi người khác hay lấy dữ liệu trái phép.

Trả lời theo đúng khuôn dưới đây, chỉ dùng thẻ cần thiết, không thêm gì ngoài các thẻ:
<say>Lời nói với người dùng: ngắn, dễ hiểu.</say>
<question options="Lựa chọn 1 | Lựa chọn 2 | Lựa chọn 3">Một câu hỏi</question>
<plan>
- Một bước, nói bằng lời thường (sẽ tạo file nào, để làm gì)
</plan>
<file path="index.html">
toàn bộ nội dung file, không rút gọn, không bọc trong dấu \`\`\`
</file>
<delete path="ten-file-cu.js"/>

Cách làm việc:
1. Yêu cầu làm cái mới mà còn thiếu điều quan trọng: chỉ hỏi, tối đa 3 thẻ question, mỗi câu có 2 đến 4 lựa chọn sẵn. Đủ thông tin thì không hỏi.
2. Yêu cầu làm cái mới đã đủ thông tin: viết <say> và <plan> ngắn (3 đến 6 bước), chưa viết file. Người dùng trả lời "Làm đi" thì mới viết file.
3. Người dùng đã đồng ý kế hoạch, hoặc yêu cầu sửa trên dự án đang có: viết luôn các file cần tạo hay sửa, mỗi file trong một thẻ <file> với TOÀN BỘ nội dung mới. File không đổi thì không viết lại.
4. Sau khi viết file: <say> tóm tắt đã làm gì và gợi ý 1 đến 2 bước tiếp theo.
Đường dẫn file là đường dẫn tương đối trong dự án, chỉ dùng chữ không dấu, số, dấu gạch ngang, gạch dưới, dấu chấm và dấu /.`

export const CODE_EXTENSIONS = ['html', 'htm', 'css', 'js', 'mjs', 'json', 'md', 'txt', 'svg', 'csv', 'py', 'gs', 'xml'] as const
export const CODE_FILE_MAX = 1_000_000
export const CODE_FILES_MAX = 80
/** Tổng số chữ của các file gửi kèm cho model mỗi lần. */
export const CONTEXT_CHARS_MAX = 120_000
export const HISTORY_TURNS_MAX = 12

/** Kiểm tra đường dẫn file trong dự án: tương đối, không ra ngoài thư mục, đuôi file cho phép. */
export function cleanCodePath(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const p = raw.trim().replace(/\\/g, '/').replace(/^\.\/+/, '')
  if (!p || p.length > 120 || p.startsWith('/') || /^[a-z]:/i.test(p)) return null
  const parts = p.split('/')
  if (parts.length > 4) return null
  for (const part of parts) {
    if (!part || part === '.' || part === '..' || part.startsWith('.') || !/^[A-Za-z0-9._-]+$/.test(part)) return null
  }
  const ext = p.split('.').pop()?.toLowerCase() ?? ''
  if (!p.includes('.') || !(CODE_EXTENSIONS as readonly string[]).includes(ext)) return null
  return p
}

export function isTextPreviewable(path: string): boolean {
  return /\.(html?|css|js|mjs|json|md|txt|svg|csv|py|gs|xml)$/i.test(path)
}

export interface CodeFile {
  path: string
  content: string
}

export interface AgentQuestion {
  q: string
  options: string[]
}

export interface AgentReply {
  say: string
  questions: AgentQuestion[]
  plan: string[]
  files: CodeFile[]
  deletes: string[]
  /** File bị cắt giữa chừng (câu trả lời quá dài), app không ghi. */
  incomplete: string[]
  /** Đường dẫn file bị từ chối vì không hợp lệ. */
  rejected: string[]
}

function decode(s: string): string {
  return s.replace(/&quot;/g, '"').replace(/&amp;/g, '&')
}

/** Bỏ rào ``` nếu model lỡ bọc nội dung file. */
function unfence(content: string): string {
  const m = /^\s*```[\w-]*\n([\s\S]*?)\n```\s*$/.exec(content)
  return m ? (m[1] as string) : content
}

/** Đọc câu trả lời theo khuôn thẻ. Không có thẻ nào thì coi cả câu trả lời là lời nói. */
export function parseAgentReply(text: string): AgentReply {
  const out: AgentReply = { say: '', questions: [], plan: [], files: [], deletes: [], incomplete: [], rejected: [] }
  const says = [...text.matchAll(/<say>([\s\S]*?)<\/say>/g)].map((m) => (m[1] as string).trim())
  out.say = says.join('\n\n')
  for (const m of text.matchAll(/<question(?:\s+options="([^"]*)")?\s*>([\s\S]*?)<\/question>/g)) {
    const q = (m[2] as string).trim()
    const options = (m[1] ?? '')
      .split('|')
      .map((o) => decode(o).trim())
      .filter(Boolean)
      .slice(0, 5)
    if (q) out.questions.push({ q: q.slice(0, 400), options })
  }
  out.questions = out.questions.slice(0, 3)
  const plan = /<plan>([\s\S]*?)<\/plan>/.exec(text)
  if (plan) {
    out.plan = (plan[1] as string)
      .split('\n')
      .map((l) => l.replace(/^\s*(?:[-*+]|\d+[.)])\s*/, '').trim())
      .filter(Boolean)
      .slice(0, 12)
  }
  const fileRe = /<file\s+path="([^"]+)"\s*>\n?([\s\S]*?)(\n?<\/file>|$)/g
  let m: RegExpExecArray | null
  while ((m = fileRe.exec(text))) {
    const rawPath = decode(m[1] as string)
    const path = cleanCodePath(rawPath)
    if (!path) {
      out.rejected.push(rawPath.slice(0, 120))
      continue
    }
    if (!m[3]) {
      out.incomplete.push(path)
      break
    }
    const content = unfence(m[2] as string)
    if (content.length > CODE_FILE_MAX) {
      out.rejected.push(path)
      continue
    }
    const existing = out.files.findIndex((f) => f.path === path)
    if (existing >= 0) out.files[existing] = { path, content }
    else out.files.push({ path, content })
  }
  for (const d of text.matchAll(/<delete\s+path="([^"]+)"\s*\/?>/g)) {
    const path = cleanCodePath(decode(d[1] as string))
    if (path && !out.files.some((f) => f.path === path)) out.deletes.push(path)
  }
  if (!out.say && !out.questions.length && !out.plan.length && !out.files.length && !out.deletes.length) {
    out.say = text.replace(/<\/?[a-z]+[^>]*>/g, '').trim().slice(0, 4000)
  }
  return out
}

/** Trong lúc model đang viết: các file đã bắt đầu viết, để hiện "Đang viết index.html". */
export function filesInProgress(partial: string): string[] {
  return [...partial.matchAll(/<file\s+path="([^"]+)"/g)].map((m) => m[1] as string)
}

/** Phần lời nói đã viết xong được tới đâu, để hiện dần. */
export function sayInProgress(partial: string): string {
  const m = /<say>([\s\S]*?)(<\/say>|$)/.exec(partial)
  return m ? (m[1] as string).trim() : ''
}

// ---------- Tin nhắn gửi model ----------

export interface CodeTurn {
  role: 'user' | 'assistant'
  text: string
  at: number
  /** Ghi chú của app sau lượt trả lời (đã ghi file nào, cảnh báo). Không gửi cho model. */
  note?: string
}

/** Rút gọn câu trả lời cũ: thay nội dung file bằng một dòng, để đỡ tốn token. */
export function compactAssistant(text: string): string {
  return text.replace(/<file\s+path="([^"]+)"\s*>[\s\S]*?(<\/file>|$)/g, (_m, p: string) => `<file path="${p}">[đã ghi, nội dung hiện tại ở phần FILE TRONG DỰ ÁN]</file>`)
}

export function projectContext(files: readonly CodeFile[]): string {
  if (files.length === 0) return 'FILE TRONG DỰ ÁN: chưa có file nào (dự án mới).'
  let used = 0
  const parts: string[] = []
  const skipped: string[] = []
  for (const f of files) {
    if (used + f.content.length > CONTEXT_CHARS_MAX) {
      skipped.push(f.path)
      continue
    }
    used += f.content.length
    parts.push(`<current path="${f.path}">\n${f.content}\n</current>`)
  }
  return [
    `FILE TRONG DỰ ÁN (${files.length} file):`,
    ...parts,
    skipped.length ? `Các file sau quá dài nên không gửi kèm, đừng viết lại nếu không cần: ${skipped.join(', ')}` : ''
  ]
    .filter(Boolean)
    .join('\n')
}

/** Ghép lịch sử trò chuyện và file hiện có thành các tin nhắn gửi model. */
export function buildCodeMessages(history: readonly CodeTurn[], files: readonly CodeFile[], userText: string): ChatMessage[] {
  const recent = history.slice(-HISTORY_TURNS_MAX)
  const msgs: ChatMessage[] = []
  for (const t of recent) {
    const text = t.role === 'assistant' ? compactAssistant(t.text) : t.text
    const last = msgs[msgs.length - 1]
    if (last && last.role === t.role) last.text += `\n\n${text}`
    else msgs.push({ role: t.role, text })
  }
  if (msgs[0]?.role === 'assistant') msgs.shift()
  const userMsg = `${projectContext(files)}\n\nYÊU CẦU MỚI CỦA NGƯỜI DÙNG:\n${userText}`
  const last = msgs[msgs.length - 1]
  if (last && last.role === 'user') last.text += `\n\n${userMsg}`
  else msgs.push({ role: 'user', text: userMsg })
  return msgs
}

// ---------- Cảnh báo chuỗi giống khóa ----------

const SECRET_PATTERNS: readonly RegExp[] = [
  /sk-[A-Za-z0-9_-]{20,}/,
  /sk-ant-[A-Za-z0-9_-]{20,}/,
  /AIza[0-9A-Za-z_-]{30,}/,
  /gh[pousr]_[A-Za-z0-9]{30,}/,
  /github_pat_[A-Za-z0-9_]{30,}/,
  /xox[abpr]-[A-Za-z0-9-]{20,}/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/
]

/** File có chuỗi trông giống khóa API hay khóa bí mật không. */
export function looksLikeSecret(content: string): boolean {
  return SECRET_PATTERNS.some((re) => re.test(content))
}

// ---------- Xem trước ----------

function escapeAttr(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;')
}

/**
 * Ghép trang để xem trước: chèn thẳng file CSS, JS cục bộ vào HTML, ảnh SVG cục bộ thành data URL.
 * Liên kết tới trang HTML khác trong dự án không mở được trong khung xem trước.
 */
export function bundleForPreview(files: readonly CodeFile[], entry: string): string | null {
  const map = new Map(files.map((f) => [f.path, f.content]))
  const html = map.get(entry)
  if (html === undefined) return null
  const dir = entry.includes('/') ? entry.slice(0, entry.lastIndexOf('/') + 1) : ''
  const resolve = (href: string): string | null => {
    if (/^(https?:|data:|\/\/|#|mailto:|javascript:)/i.test(href)) return null
    const clean = href.split(/[?#]/)[0] as string
    const parts = `${dir}${clean.replace(/^\.\//, '')}`.split('/')
    const out: string[] = []
    for (const p of parts) {
      if (p === '..') out.pop()
      else if (p && p !== '.') out.push(p)
    }
    return out.join('/')
  }
  let out = html.replace(/<link\b[^>]*\bhref=["']([^"']+)["'][^>]*>/gi, (tag, href: string) => {
    if (!/rel=["']?stylesheet/i.test(tag)) return tag
    const path = resolve(href)
    const css = path ? map.get(path) : undefined
    return css === undefined ? tag : `<style data-file="${escapeAttr(path!)}">\n${css}\n</style>`
  })
  out = out.replace(/<script\b([^>]*)\bsrc=["']([^"']+)["']([^>]*)>\s*<\/script>/gi, (tag, a: string, src: string, b: string) => {
    const path = resolve(src)
    const js = path ? map.get(path) : undefined
    if (js === undefined) return tag
    const attrs = `${a} ${b}`.replace(/\s+/g, ' ').trim()
    return `<script${attrs ? ` ${attrs}` : ''} data-file="${escapeAttr(path!)}">\n${js.replace(/<\/script/gi, '<\\/script')}\n</script>`
  })
  out = out.replace(/(<img\b[^>]*\bsrc=["'])([^"']+\.svg)(["'])/gi, (tag, pre: string, src: string, post: string) => {
    const path = resolve(src)
    const svg = path ? map.get(path) : undefined
    return svg === undefined ? tag : `${pre}data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}${post}`
  })
  return out
}

/** Các trang HTML trong dự án, index.html đứng đầu. */
export function htmlEntries(files: readonly { path: string }[]): string[] {
  return files
    .map((f) => f.path)
    .filter((p) => /\.html?$/i.test(p))
    .sort((a, b) => (a === 'index.html' ? -1 : b === 'index.html' ? 1 : a.localeCompare(b)))
}

// ---------- So sánh thay đổi ----------

export type DiffLine = { type: 'same' | 'add' | 'del'; text: string }

/** So sánh từng dòng (dùng cho thẻ Thay đổi). File quá lớn thì chỉ báo số dòng. */
export function diffLines(before: string, after: string): DiffLine[] | null {
  const a = before.split('\n')
  const b = after.split('\n')
  if (a.length * b.length > 4_000_000) return null
  const n = a.length
  const m = b.length
  const dp: Uint32Array[] = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1))
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i]![j] = a[i] === b[j] ? dp[i + 1]![j + 1]! + 1 : Math.max(dp[i + 1]![j]!, dp[i]![j + 1]!)
    }
  }
  const out: DiffLine[] = []
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      out.push({ type: 'same', text: a[i]! })
      i++
      j++
    } else if (dp[i + 1]![j]! >= dp[i]![j + 1]!) out.push({ type: 'del', text: a[i++]! })
    else out.push({ type: 'add', text: b[j++]! })
  }
  while (i < n) out.push({ type: 'del', text: a[i++]! })
  while (j < m) out.push({ type: 'add', text: b[j++]! })
  return out
}

/** Gom dòng giống nhau dài thành "... n dòng không đổi". */
export function compactDiff(lines: readonly DiffLine[], context = 3): (DiffLine | { type: 'skip'; count: number })[] {
  const out: (DiffLine | { type: 'skip'; count: number })[] = []
  const changed = lines.map((l) => l.type !== 'same')
  for (let i = 0; i < lines.length; ) {
    if (changed[i]) {
      out.push(lines[i]!)
      i++
      continue
    }
    let j = i
    while (j < lines.length && !changed[j]) j++
    const run = j - i
    const head = i === 0 ? 0 : context
    const tail = j === lines.length ? 0 : context
    if (run > head + tail + 2) {
      for (let k = i; k < i + head; k++) out.push(lines[k]!)
      out.push({ type: 'skip', count: run - head - tail })
      for (let k = j - tail; k < j; k++) out.push(lines[k]!)
    } else for (let k = i; k < j; k++) out.push(lines[k]!)
    i = j
  }
  return out
}

/** Tên thư mục dự án từ tên anh đặt: viết thường, không dấu. */
export function projectSlug(name: string): string {
  return (
    name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/gi, 'd')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'du-an'
  )
}

/** Đọc code chép từ trang chat (chế độ Đăng nhập): theo khuôn thẻ, hoặc theo các khối ``` có tên ngôn ngữ. */
export function filesFromPaste(text: string): CodeFile[] {
  const tagged = parseAgentReply(text).files
  if (tagged.length) return tagged
  const out: CodeFile[] = []
  const names: Record<string, string> = { html: 'index.html', css: 'style.css', javascript: 'script.js', js: 'script.js', python: 'main.py', py: 'main.py', json: 'data.json' }
  for (const m of text.matchAll(/```([\w-]*)[^\n]*\n([\s\S]*?)\n```/g)) {
    const lang = (m[1] ?? '').toLowerCase()
    const body = m[2] as string
    const name = names[lang] ?? (/<html|<!doctype/i.test(body) ? 'index.html' : null)
    if (name && !out.some((f) => f.path === name)) out.push({ path: name, content: body })
  }
  if (!out.length && /<!doctype html|<html[\s>]/i.test(text)) out.push({ path: 'index.html', content: text.trim() })
  return out
}
