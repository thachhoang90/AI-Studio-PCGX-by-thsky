import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { AskImage } from '../../../shared/ai'
import { GEMINI_IMAGE_MODELS, IMAGE_COUNT_MAX, IMAGE_PROMPT_MAX } from '../../../shared/imageGen'

export interface RefImage {
  image: AskImage
  preview: string
  label: string
}

// Bảng Tạo ảnh: prompt đang dùng, model, số ảnh và các ảnh vừa tạo (mã trong Thư viện).

interface ImageGenState {
  prompt: string
  model: string
  count: number
  /** Ảnh của các lần tạo gần nhất, mới nhất trước. */
  recent: string[]
  /** Ảnh tham chiếu gửi sang từ Phân tích ảnh hay Thiết kế; bảng Tạo ảnh lấy rồi xóa. Không lưu lại. */
  pendingRefs: RefImage[] | null
  setPendingRefs: (refs: RefImage[] | null) => void
  setPrompt: (prompt: string) => void
  setModel: (model: string) => void
  setCount: (count: number) => void
  addRecent: (ids: string[]) => void
  forget: (ids: string[]) => void
}

export const useImageGen = create<ImageGenState>()(
  persist(
    (set) => ({
      prompt: '',
      model: GEMINI_IMAGE_MODELS[0]!,
      count: 2,
      recent: [],
      pendingRefs: null,
      setPendingRefs: (pendingRefs) => set({ pendingRefs }),
      setPrompt: (prompt) => set({ prompt: prompt.slice(0, IMAGE_PROMPT_MAX) }),
      setModel: (model) => set({ model }),
      setCount: (count) => set({ count: Math.max(1, Math.min(IMAGE_COUNT_MAX, count)) }),
      addRecent: (ids) => set((s) => ({ recent: [...ids, ...s.recent.filter((x) => !ids.includes(x))].slice(0, 24) })),
      forget: (ids) => set((s) => ({ recent: s.recent.filter((x) => !ids.includes(x)) }))
    }),
    {
      name: 'ai-studio-pcgx:tao-anh',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ prompt: s.prompt, model: s.model, count: s.count, recent: s.recent }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<ImageGenState>
        return {
          ...current,
          prompt: typeof p.prompt === 'string' ? p.prompt.slice(0, IMAGE_PROMPT_MAX) : '',
          model: typeof p.model === 'string' && GEMINI_IMAGE_MODELS.includes(p.model) ? p.model : current.model,
          count: typeof p.count === 'number' && p.count >= 1 && p.count <= IMAGE_COUNT_MAX ? Math.round(p.count) : current.count,
          recent: Array.isArray(p.recent) ? p.recent.filter((x): x is string => typeof x === 'string' && /^[a-z0-9-]{3,60}$/.test(x)).slice(0, 24) : []
        }
      }
    }
  )
)
