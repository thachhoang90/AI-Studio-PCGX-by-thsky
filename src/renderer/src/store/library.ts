import { create } from 'zustand'
import type { LedgerEntry, PriceTable } from '../../../shared/cost'
import type { LibraryKind, LibraryState } from '../../../shared/library'

// Thư viện, dự án và sổ chi phí: bản sao ở giao diện của dữ liệu tiến trình chính giữ trên máy.

interface LibraryUi {
  data: LibraryState | null
  cost: { entries: LedgerEntry[]; prices: PriceTable } | null
  /** Bộ lọc của màn hình Thư viện; '*' là mọi dự án. */
  filter: { kind: LibraryKind | ''; project: string; query: string }
  refresh: () => Promise<void>
  refreshCost: () => Promise<void>
  setFilter: (patch: Partial<LibraryUi['filter']>) => void
}

export const useLibrary = create<LibraryUi>((set) => ({
  data: null,
  cost: null,
  filter: { kind: '', project: '*', query: '' },
  refresh: async () => {
    const data = (await window.api?.library.state()) ?? null
    set({ data })
  },
  refreshCost: async () => {
    const cost = (await window.api?.cost.data()) ?? null
    set({ cost })
  },
  setFilter: (patch) => set((s) => ({ filter: { ...s.filter, ...patch } }))
}))
