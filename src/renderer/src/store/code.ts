import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

// Trợ lý code: chỉ nhớ dự án đang mở. Danh sách dự án, file, trò chuyện nằm ở nơi lưu dự án.

interface CodeUiState {
  activeId: string | null
  setActive: (id: string | null) => void
}

export const useCodeUi = create<CodeUiState>()(
  persist(
    (set) => ({
      activeId: null,
      setActive: (id) => set({ activeId: id })
    }),
    {
      name: 'ai-studio-pcgx:tro-ly-code',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      merge: (persisted, current) => {
        const p = persisted as Partial<CodeUiState> | undefined
        return { ...current, activeId: typeof p?.activeId === 'string' ? p.activeId : null }
      }
    }
  )
)
