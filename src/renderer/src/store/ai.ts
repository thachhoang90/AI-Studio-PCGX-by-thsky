import { create } from 'zustand'
import type { AiStatus } from '../../../shared/ai'

// Trạng thái khóa và model lấy từ tiến trình chính. Không bao giờ có khóa đầy đủ.

interface AiUiState {
  status: AiStatus | null
  loaded: boolean
  refresh: () => Promise<void>
}

export const useAi = create<AiUiState>((set) => ({
  status: null,
  loaded: false,
  refresh: async () => {
    const status = (await window.api?.ai.status()) ?? null
    set({ status, loaded: true })
  }
}))
