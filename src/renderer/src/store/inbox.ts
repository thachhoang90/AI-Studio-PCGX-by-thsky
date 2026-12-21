import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { MAX_PASTE_LENGTH, classifyPaste, type PasteKind } from '../../../shared/inbox'
import { isWorkspaceId, type WorkspaceId } from '../../../shared/prompts'

export interface InboxItem {
  id: string
  text: string
  kind: PasteKind
  label: string
  summary: string
  /** Tab đang mở lúc dán. */
  from: WorkspaceId
  createdAt: number
}

export const MAX_INBOX_ITEMS = 100

export type AddResult = { ok: true; item: InboxItem } | { ok: false; reason: 'empty' | 'too_long' | 'duplicate' }

export interface InboxState {
  items: InboxItem[]
  addText: (text: string, from: WorkspaceId, now?: number) => AddResult
  remove: (id: string) => void
  clear: () => void
}

const KINDS: readonly PasteKind[] = ['code', 'json', 'prompt', 'van_ban']

function isItem(value: unknown): value is InboxItem {
  if (!value || typeof value !== 'object') return false
  const v = value as Record<string, unknown>
  return (
    typeof v.id === 'string' &&
    typeof v.text === 'string' &&
    v.text.length <= MAX_PASTE_LENGTH &&
    typeof v.label === 'string' &&
    typeof v.summary === 'string' &&
    typeof v.createdAt === 'number' &&
    isWorkspaceId(v.from) &&
    (KINDS as readonly unknown[]).includes(v.kind)
  )
}

export const useInbox = create<InboxState>()(
  persist(
    (set, get) => ({
      items: [],
      addText: (raw, from, now = Date.now()) => {
        const text = raw.trim()
        if (!text) return { ok: false, reason: 'empty' }
        if (text.length > MAX_PASTE_LENGTH) return { ok: false, reason: 'too_long' }
        if (get().items[0]?.text === text) return { ok: false, reason: 'duplicate' }
        const item: InboxItem = { id: `${now}-${Math.random().toString(36).slice(2, 8)}`, text, from, createdAt: now, ...classifyPaste(text) }
        set((s) => ({ items: [item, ...s.items].slice(0, MAX_INBOX_ITEMS) }))
        return { ok: true, item }
      },
      remove: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
      clear: () => set({ items: [] })
    }),
    {
      name: 'ai-studio-pcgx:hop-nhan',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ items: s.items }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<InboxState>
        const items = Array.isArray(p.items) ? p.items.filter(isItem).slice(0, MAX_INBOX_ITEMS) : []
        return { ...current, items }
      }
    }
  )
)
