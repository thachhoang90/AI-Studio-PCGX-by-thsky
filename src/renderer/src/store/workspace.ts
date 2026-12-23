import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { isVendorId, type VendorId } from '../../../shared/chat'
import { WORKSPACE_IDS, getTemplate, templatesFor, type WorkspaceId } from '../../../shared/prompts'

export type WorkMode = 'login' | 'api'

/** Anh chốt: Viết kịch bản và Tạo ảnh mở ở chế độ Đăng nhập, Trợ lý code mở ở chế độ API. */
export const DEFAULT_MODES: Record<WorkspaceId, WorkMode> = { 'kich-ban': 'login', 'tieu-thuyet': 'api', 'tao-anh': 'login', 'thiet-ke': 'api', code: 'api' }
export const DEFAULT_VENDORS: Record<WorkspaceId, VendorId> = {
  'kich-ban': 'claude',
  'tieu-thuyet': 'claude',
  'tao-anh': 'gemini',
  'thiet-ke': 'gemini',
  code: 'claude'
}

function firstTemplate(w: WorkspaceId): string {
  return templatesFor(w)[0]?.id ?? ''
}

export interface WorkspaceState {
  modes: Record<WorkspaceId, WorkMode>
  vendors: Record<WorkspaceId, VendorId>
  templates: Record<WorkspaceId, string>
  /** Nội dung các ô của mẫu prompt, theo từng mẫu. */
  fieldValues: Record<string, Record<string, string>>
  showSidebars: boolean
  setMode: (w: WorkspaceId, mode: WorkMode) => void
  setVendor: (w: WorkspaceId, vendor: VendorId) => void
  setTemplate: (w: WorkspaceId, id: string) => void
  setField: (templateId: string, key: string, value: string) => void
  toggleSidebars: () => void
}

export const useWorkspace = create<WorkspaceState>()(
  persist(
    (set) => ({
      modes: { ...DEFAULT_MODES },
      vendors: { ...DEFAULT_VENDORS },
      templates: {
        'kich-ban': firstTemplate('kich-ban'),
        'tieu-thuyet': firstTemplate('tieu-thuyet'),
        'tao-anh': firstTemplate('tao-anh'),
        'thiet-ke': firstTemplate('thiet-ke'),
        code: firstTemplate('code')
      },
      fieldValues: {},
      showSidebars: true,
      setMode: (w, mode) => set((s) => ({ modes: { ...s.modes, [w]: mode } })),
      setVendor: (w, vendor) => set((s) => ({ vendors: { ...s.vendors, [w]: vendor } })),
      setTemplate: (w, id) => set((s) => ({ templates: { ...s.templates, [w]: getTemplate(id)?.workspace === w ? id : firstTemplate(w) } })),
      setField: (templateId, key, value) => set((s) => ({ fieldValues: { ...s.fieldValues, [templateId]: { ...s.fieldValues[templateId], [key]: value } } })),
      toggleSidebars: () => set((s) => ({ showSidebars: !s.showSidebars }))
    }),
    {
      name: 'ai-studio-pcgx:khu-lam-viec',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        modes: s.modes,
        vendors: s.vendors,
        templates: s.templates,
        fieldValues: s.fieldValues,
        showSidebars: s.showSidebars
      }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<WorkspaceState>
        const modes = { ...current.modes }
        const vendors = { ...current.vendors }
        const templates = { ...current.templates }
        for (const w of WORKSPACE_IDS) {
          const m = p.modes?.[w]
          if (m === 'login' || m === 'api') modes[w] = m
          const v = p.vendors?.[w]
          if (isVendorId(v)) vendors[w] = v
          const t = p.templates?.[w]
          if (typeof t === 'string' && getTemplate(t)?.workspace === w) templates[w] = t
        }
        const fieldValues: Record<string, Record<string, string>> = {}
        if (p.fieldValues && typeof p.fieldValues === 'object') {
          for (const [tid, values] of Object.entries(p.fieldValues)) {
            if (!getTemplate(tid) || !values || typeof values !== 'object') continue
            fieldValues[tid] = Object.fromEntries(
              Object.entries(values).filter((e): e is [string, string] => typeof e[1] === 'string' && e[1].length <= 50_000)
            )
          }
        }
        return {
          ...current,
          modes,
          vendors,
          templates,
          fieldValues,
          showSidebars: typeof p.showSidebars === 'boolean' ? p.showSidebars : current.showSidebars
        }
      }
    }
  )
)
