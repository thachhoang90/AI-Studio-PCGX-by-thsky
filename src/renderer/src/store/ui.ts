import { create } from 'zustand'
import { sectionFromHash, type SectionId } from '../../../shared/sections'

interface UiState {
  section: SectionId
  setSection: (id: SectionId) => void
}

// Mục đang mở ghi vào phần # của địa chỉ, để bản web tải lại vẫn ở đúng trang.
export const useUi = create<UiState>((set) => ({
  section: sectionFromHash(typeof window === 'undefined' ? '' : window.location.hash),
  setSection: (id) => {
    if (window.location.hash !== `#${id}`) window.history.replaceState(null, '', `#${id}`)
    set({ section: id })
  }
}))
