// Kiểu dữ liệu dùng chung của dự án code, cho bản Windows (file trên máy) và bản web (bộ nhớ trình duyệt).

import type { CodeFile, CodeTurn } from './codeAgent'

export interface CodeProject {
  id: string
  name: string
  createdAt: number
  updatedAt: number
  fileCount: number
}

export interface CodeChange {
  path: string
  /** null là xóa file. */
  content: string | null
}

export interface UndoStep {
  at: number
  note: string
  /** Nội dung trước khi sửa; null là lúc đó file chưa có. */
  before: Record<string, string | null>
}

export const UNDO_MAX = 20
export const CHAT_TURNS_MAX = 200

export type CodeResult<T> = ({ ok: true } & T) | { ok: false; error: string }

export interface CodeApi {
  rootDir: () => Promise<string>
  list: () => Promise<CodeProject[]>
  create: (name: string) => Promise<CodeResult<{ project: CodeProject }>>
  remove: (id: string) => Promise<CodeResult<object>>
  files: (id: string) => Promise<{ path: string; size: number }[]>
  readAll: (id: string) => Promise<CodeFile[]>
  apply: (id: string, changes: CodeChange[], note: string) => Promise<CodeResult<{ undo: number; before: Record<string, string | null> }>>
  undo: (id: string) => Promise<CodeResult<{ undo: number; restored: string[]; note: string }>>
  undoCount: (id: string) => Promise<number>
  loadChat: (id: string) => Promise<CodeTurn[]>
  saveChat: (id: string, turns: CodeTurn[]) => Promise<CodeResult<object>>
  /** Chỉ bản Windows: mở thư mục dự án. */
  reveal?: (id: string) => Promise<boolean>
}

export function isProjectId(v: unknown): v is string {
  return typeof v === 'string' && /^[a-z0-9-]{1,48}$/.test(v)
}

export function cleanTurns(v: unknown): CodeTurn[] {
  if (!Array.isArray(v)) return []
  return v
    .filter(
      (t): t is CodeTurn =>
        !!t && typeof t === 'object' && ((t as CodeTurn).role === 'user' || (t as CodeTurn).role === 'assistant') && typeof (t as CodeTurn).text === 'string' && typeof (t as CodeTurn).at === 'number'
    )
    .map((t) => ({ role: t.role, text: t.text.slice(0, 400_000), at: t.at, ...(typeof t.note === 'string' && t.note ? { note: t.note.slice(0, 2000) } : {}) }))
    .slice(-CHAT_TURNS_MAX)
}
