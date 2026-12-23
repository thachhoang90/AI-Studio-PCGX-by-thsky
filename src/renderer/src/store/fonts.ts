import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { fontImageSuffix, fontRule, previewFamily, type FontEntry, type FontPatch } from '../../../shared/fonts'

// Font chữ quy định (bản 1.2.2): danh sách font nằm ở app Windows (thư mục dữ liệu) hoặc trình duyệt (IndexedDB);
// ở đây chỉ giữ công tắc "Chỉ sử dụng các bộ font chữ quy định" và câu mẫu xem trước.

interface FontState {
  fonts: FontEntry[]
  loaded: boolean
  onlyListed: boolean
  sample: string
  refresh: () => Promise<void>
  upload: (files: File[]) => Promise<string[]>
  update: (id: string, patch: FontPatch) => Promise<void>
  remove: (id: string) => Promise<void>
  setOnlyListed: (on: boolean) => void
  setSample: (text: string) => void
}

export const DEFAULT_SAMPLE = 'KHAI TRƯƠNG ƯU ĐÃI. Chữ Việt rõ ràng: ắ ằ ẳ ẵ ặ, ế ề ể ễ ệ, ở ỡ ợ 0123456789'

export const useFonts = create<FontState>()(
  persist(
    (set, get) => ({
      fonts: [],
      loaded: false,
      onlyListed: false,
      sample: DEFAULT_SAMPLE,
      refresh: async () => {
        const fonts = (await window.api?.fonts.list()) ?? []
        set({ fonts, loaded: true })
      },
      upload: async (files) => {
        const errors: string[] = []
        for (const file of files) {
          const r = await window.api?.fonts.add(file.name, new Uint8Array(await file.arrayBuffer()))
          if (r && !r.ok) errors.push(r.error)
        }
        await get().refresh()
        return errors
      },
      update: async (id, patch) => {
        set((s) => ({ fonts: s.fonts.map((f) => (f.id === id ? { ...f, ...patch } : f)) }))
        await window.api?.fonts.update(id, patch)
      },
      remove: async (id) => {
        await window.api?.fonts.remove(id)
        await get().refresh()
      },
      setOnlyListed: (on) => set({ onlyListed: on }),
      setSample: (text) => set({ sample: text.slice(0, 200) })
    }),
    {
      name: 'ai-studio-pcgx:font-quy-dinh',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ onlyListed: s.onlyListed, sample: s.sample }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<FontState>
        return {
          ...current,
          onlyListed: p.onlyListed === true,
          sample: typeof p.sample === 'string' && p.sample.trim() ? p.sample.slice(0, 200) : current.sample
        }
      }
    }
  )
)

/** Ràng buộc font cho prompt: rỗng khi công tắc tắt hoặc chưa có font. */
export function useFontRule(lang: 'en' | 'vi' = 'en'): string {
  const fonts = useFonts((s) => s.fonts)
  const on = useFonts((s) => s.onlyListed)
  return on ? fontRule(fonts, lang) : ''
}

/** Dòng kiểu chữ thêm vào prompt tạo ảnh trong tab Thiết kế khi công tắc bật. */
export function fontSuffixFor(prompt: string): string {
  const s = useFonts.getState()
  return s.onlyListed ? fontImageSuffix(s.fonts, prompt) : ''
}

const loadedFaces = new Set<string>()

/** Nạp font vào trang để xem trước (FontFace với dữ liệu file, không qua địa chỉ nào). */
export async function loadPreview(id: string): Promise<boolean> {
  if (loadedFaces.has(id)) return true
  const bytes = await window.api?.fonts.data(id)
  if (!bytes) return false
  try {
    const face = new FontFace(previewFamily(id), new Uint8Array(bytes))
    await face.load()
    document.fonts.add(face)
    loadedFaces.add(id)
    return true
  } catch {
    return false
  }
}
