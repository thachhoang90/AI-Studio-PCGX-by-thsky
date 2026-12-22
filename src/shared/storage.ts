// Thư mục lưu và dọn dung lượng (bản 1.0.1). Kiểu dữ liệu và các phép tính không phụ thuộc Electron.

export type FolderKind = 'library' | 'code' | 'exports'

export const FOLDER_KINDS: readonly { id: FolderKind; label: string; note: string; movable: boolean }[] = [
  { id: 'library', label: 'Thư viện', note: 'Ảnh đã tạo, kịch bản, prompt, Hộp nhận và danh sách dự án.', movable: true },
  { id: 'code', label: 'Dự án code', note: 'Mỗi dự án của Trợ lý code là một thư mục con.', movable: true },
  { id: 'exports', label: 'File xuất', note: 'Nơi hộp thoại Lưu mở sẵn khi anh xuất .docx, .md, .zip hay lưu ảnh.', movable: false }
]

/** Tên thư mục con app tự tạo khi anh chọn một thư mục đang có file khác. */
export const SUBFOLDER: Record<FolderKind, string> = {
  library: 'AI Studio PCGX - Thu vien',
  code: 'AI Studio PCGX - Code',
  exports: ''
}

export function isFolderKind(v: unknown): v is FolderKind {
  return v === 'library' || v === 'code' || v === 'exports'
}

export interface FolderInfo {
  kind: FolderKind
  path: string
  isDefault: boolean
  bytes: number
}

/** Kết quả khi anh chọn thư mục mới, trước khi xác nhận chuyển hay không. */
export type FolderPick =
  | { ok: true; kind: FolderKind; path: string; hasData: boolean; same: boolean; note: string }
  | { ok: false; canceled?: boolean; error?: string }

export type MoveMode = 'move' | 'switch'

export type CleanGroupId = 'cache-app' | 'cache-chat' | 'chat-login' | 'temp' | 'orphan-images' | 'code-undo' | 'loose-images'

export interface CleanGroup {
  id: CleanGroupId
  label: string
  detail: string
  bytes: number
  count: number
  /** Xóa làm mất thứ anh có thể cần (phiên đăng nhập, ảnh, khả năng Hoàn tác): không chọn sẵn, cảnh báo đỏ. */
  risky: boolean
}

export interface StorageReport {
  groups: CleanGroup[]
  /** Dung lượng đang dùng theo từng phần, để anh nắm tổng quát. */
  usage: { label: string; bytes: number }[]
  /** Bản web: hạn mức trình duyệt cho trang này. */
  quota?: number
}

export type CleanResult = { ok: true; freed: number; errors: string[] } | { ok: false; error: string }

export function formatBytes(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '0 KB'
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1).replace('.', ',')} MB`
  return `${(n / 1024 / 1024 / 1024).toFixed(2).replace('.', ',')} GB`
}

/**
 * Thư mục thật sẽ dùng khi anh chọn một thư mục: thư mục trống hoặc đã có dữ liệu của app thì dùng luôn;
 * đang có file khác thì tạo thư mục con riêng để không lẫn với file của anh.
 */
export function resolveTarget(picked: string, kind: FolderKind, isEmpty: boolean, hasOurData: boolean, join: (a: string, b: string) => string): string {
  if (kind === 'exports' || isEmpty || hasOurData) return picked
  return join(picked, SUBFOLDER[kind])
}

/** a nằm trong b (hoặc trùng b), so sánh không phân biệt hoa thường như trên Windows. */
export function isInside(a: string, b: string, sep = '/'): boolean {
  const norm = (p: string): string => p.replace(/[\\/]+/g, '/').replace(/\/+$/, '').toLowerCase()
  const x = norm(a)
  const y = norm(b)
  return x === y || x.startsWith(`${y}/`) || (sep === '\\' && x.startsWith(`${y}\\`))
}

/** Ảnh trong thư mục không còn mục nào trong Thư viện trỏ tới. */
export function orphanFiles(files: readonly string[], referenced: ReadonlySet<string>): string[] {
  return files.filter((f) => !referenced.has(f))
}
