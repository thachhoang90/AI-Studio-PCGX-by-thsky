import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { ASPECTS, PROMPT_PARTS, TARGETS, emptyParts, type Aspect, type StandardizedPrompt, type TargetModel } from '../../../shared/promptTool'

// Công cụ chuẩn hoá prompt: nội dung anh đang điền, kết quả gần nhất và vài kết quả trước.

export interface PromptResult extends StandardizedPrompt {
  id: string
  at: number
  model: string
  description: string
  /** Anh đã sửa prompt hoặc các ô sau khi AI trả về, nên bản dịch có thể không còn khớp. */
  edited: boolean
}

export const MAX_HISTORY = 20

interface PromptToolState {
  description: string
  style: string
  aspect: Aspect
  target: TargetModel
  results: PromptResult[]
  activeId: string | null
  setInput: (patch: Partial<Pick<PromptToolState, 'description' | 'style' | 'aspect' | 'target'>>) => void
  add: (r: Omit<PromptResult, 'id' | 'at' | 'edited'>, now?: number) => void
  update: (id: string, patch: Partial<Pick<PromptResult, 'prompt' | 'parts'>>) => void
  setActive: (id: string | null) => void
  remove: (id: string) => void
}

function str(v: unknown, max: number): string {
  return typeof v === 'string' ? v.slice(0, max) : ''
}

function cleanResult(v: unknown): PromptResult | null {
  const o = v !== null && typeof v === 'object' ? (v as Record<string, unknown>) : null
  if (!o || typeof o.id !== 'string' || typeof o.prompt !== 'string' || !o.prompt) return null
  const partsRaw = o.parts !== null && typeof o.parts === 'object' ? (o.parts as Record<string, unknown>) : {}
  const parts = emptyParts()
  for (const p of PROMPT_PARTS) parts[p.key] = str(partsRaw[p.key], 600)
  const variants = (Array.isArray(o.variants) ? o.variants : [])
    .map((x) => (x !== null && typeof x === 'object' ? (x as Record<string, unknown>) : {}))
    .map((x) => ({ label: str(x.label, 40), prompt: str(x.prompt, 4000) }))
    .filter((x) => x.prompt)
    .slice(0, 4)
  return {
    id: o.id,
    at: typeof o.at === 'number' ? o.at : 0,
    model: str(o.model, 120),
    description: str(o.description, 4000),
    prompt: str(o.prompt, 6000),
    promptVi: str(o.promptVi, 6000),
    parts,
    variants,
    notes: str(o.notes, 600),
    edited: o.edited === true
  }
}

export const usePromptTool = create<PromptToolState>()(
  persist(
    (set) => ({
      description: '',
      style: '',
      aspect: '16:9',
      target: 'gemini',
      results: [],
      activeId: null,
      setInput: (patch) => set(patch),
      add: (r, now = Date.now()) => {
        const id = `pr-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`
        set((s) => ({ results: [{ ...r, id, at: now, edited: false }, ...s.results].slice(0, MAX_HISTORY), activeId: id }))
      },
      update: (id, patch) => set((s) => ({ results: s.results.map((r) => (r.id === id ? { ...r, ...patch, edited: true } : r)) })),
      setActive: (id) => set({ activeId: id }),
      remove: (id) => set((s) => ({ results: s.results.filter((r) => r.id !== id), activeId: s.activeId === id ? null : s.activeId }))
    }),
    {
      name: 'ai-studio-pcgx:chuan-hoa-prompt',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ description: s.description, style: s.style, aspect: s.aspect, target: s.target, results: s.results, activeId: s.activeId }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<PromptToolState>
        const results = Array.isArray(p.results)
          ? p.results
              .map(cleanResult)
              .filter((r): r is PromptResult => r !== null)
              .slice(0, MAX_HISTORY)
          : []
        return {
          ...current,
          description: str(p.description, 4000),
          style: str(p.style, 200),
          aspect: (ASPECTS as readonly unknown[]).includes(p.aspect) ? (p.aspect as Aspect) : current.aspect,
          target: TARGETS.some((t) => t.id === p.target) ? (p.target as TargetModel) : current.target,
          results,
          activeId: typeof p.activeId === 'string' && results.some((r) => r.id === p.activeId) ? p.activeId : null
        }
      }
    }
  )
)
