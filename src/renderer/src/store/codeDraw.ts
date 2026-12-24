import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { AskImage, TaskChoice } from '../../../shared/ai'
import {
  DRAW_SYSTEM,
  buildDrawRequest,
  buildDrawReviseRequest,
  drawFontRule,
  drawTitle,
  emptyDrawBrief,
  extractSvg,
  isDrawAspect,
  looksCut,
  sanitizeSvg,
  type DrawAspect,
  type DrawBrief
} from '../../../shared/codeDraw'
import { startStream, type StreamHandle } from '../lib/stream'
import { useFonts } from './fonts'

// Vẽ bằng mã (bản 1.2.3): các bản vẽ SVG và việc gọi AI. Chạy trong store để chuyển thẻ không làm dừng việc đang vẽ.

export interface DrawVersion {
  svg: string
  model: string
  /** Yêu cầu sửa tạo ra bản này; rỗng với bản đầu. */
  note: string
  at: number
}

export interface CodeDraw {
  id: string
  at: number
  title: string
  aspect: DrawAspect
  /** Nguồn: tự điền, theo mẫu, hay từ ý tưởng. */
  source: string
  versions: DrawVersion[]
  /** Bản đang xem, đếm từ 0. */
  current: number
}

export interface DrawJob {
  drawId: string | null
  chars: number
  handle: StreamHandle
}

interface CodeDrawState {
  draws: CodeDraw[]
  brief: DrawBrief
  choice: TaskChoice | null
  job: DrawJob | null
  error: string
  setBrief: (patch: Partial<DrawBrief>) => void
  setChoice: (c: TaskChoice | null) => void
  setCurrent: (id: string, index: number) => void
  remove: (id: string) => void
  clearError: () => void
  stop: () => void
  draw: (brief: DrawBrief, opts?: { context?: string[]; images?: AskImage[]; source?: string }) => Promise<void>
  revise: (id: string, instruction: string) => Promise<void>
}

const DRAWS_MAX = 12
const VERSIONS_MAX = 6

function newId(): string {
  return `ve-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

function fontInstruction(): string {
  const f = useFonts.getState()
  return drawFontRule(f.onlyListed ? f.fonts : [])
}

export const useCodeDraw = create<CodeDrawState>()(
  persist(
    (set, get) => {
      const run = async (drawId: string | null, text: string, images: AskImage[]): Promise<{ svg: string; model: string } | null> => {
        if (get().job) {
          set({ error: 'Đang vẽ một bản khác. Anh đợi xong hoặc bấm Dừng.' })
          return null
        }
        const choice = get().choice
        const handle = startStream(
          { task: 've_ma', ...(choice ? { conn: choice.conn, model: choice.model } : {}) },
          { system: DRAW_SYSTEM, messages: [{ role: 'user', text, ...(images.length ? { images } : {}) }] },
          (_p, all) => set((s) => (s.job ? { job: { ...s.job, chars: all.length } } : {}))
        )
        set({ job: { drawId, chars: 0, handle }, error: '' })
        const r = await handle.done
        set({ job: null })
        if (!r.ok) {
          set({ error: /image|vision|multimodal/i.test(r.error) ? `${r.error} Model này có thể không đọc được ảnh mẫu.` : r.error })
          return null
        }
        if (r.stopped) return null
        const raw = extractSvg(r.text)
        if (!raw) {
          set({
            error:
              r.truncated || looksCut(r.text)
                ? 'Bản vẽ dài quá trần token nên bị cắt. Anh bớt chữ, bớt chi tiết, hoặc chọn model khác.'
                : 'Model không trả về mã SVG. Anh thử lại hoặc chọn model khác (Claude vẽ SVG tốt).'
          })
          return null
        }
        const svg = sanitizeSvg(raw)
        if (!svg) {
          set({ error: 'Mã SVG không hợp lệ. Anh thử lại.' })
          return null
        }
        return { svg, model: r.model }
      }

      return {
        draws: [],
        brief: emptyDrawBrief(),
        choice: null,
        job: null,
        error: '',
        setBrief: (patch) => set((s) => ({ brief: { ...s.brief, ...patch } })),
        setChoice: (choice) => set({ choice }),
        setCurrent: (id, index) =>
          set((s) => ({ draws: s.draws.map((d) => (d.id === id ? { ...d, current: Math.max(0, Math.min(d.versions.length - 1, index)) } : d)) })),
        remove: (id) => set((s) => ({ draws: s.draws.filter((d) => d.id !== id) })),
        clearError: () => set({ error: '' }),
        stop: () => get().job?.handle.stop(),

        draw: async (brief, opts = {}) => {
          const r = await run(null, buildDrawRequest(brief, fontInstruction(), opts.context ?? []), opts.images ?? [])
          if (!r) return
          const d: CodeDraw = {
            id: newId(),
            at: Date.now(),
            title: drawTitle(brief),
            aspect: brief.aspect,
            source: opts.source ?? 'Tự điền',
            versions: [{ svg: r.svg, model: r.model, note: '', at: Date.now() }],
            current: 0
          }
          set((s) => ({ draws: [d, ...s.draws].slice(0, DRAWS_MAX) }))
        },

        revise: async (id, instruction) => {
          const d = get().draws.find((x) => x.id === id)
          const base = d?.versions[d.current]
          if (!d || !base || !instruction.trim()) return
          const r = await run(id, buildDrawReviseRequest(base.svg, instruction, fontInstruction()), [])
          if (!r) return
          set((s) => ({
            draws: s.draws.map((x) => {
              if (x.id !== id) return x
              const versions = [...x.versions, { svg: r.svg, model: r.model, note: instruction.trim(), at: Date.now() }].slice(-VERSIONS_MAX)
              return { ...x, versions, current: versions.length - 1 }
            })
          }))
        }
      }
    },
    {
      name: 'ai-studio-pcgx:ve-bang-ma',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ draws: s.draws, brief: s.brief }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<CodeDrawState>
        const draws = (Array.isArray(p.draws) ? p.draws : [])
          .filter((d): d is CodeDraw => !!d && typeof d.id === 'string' && Array.isArray(d.versions) && d.versions.length > 0 && isDrawAspect(d.aspect))
          .map((d) => ({ ...d, versions: d.versions.filter((v) => typeof v.svg === 'string' && sanitizeSvg(v.svg) === v.svg) }))
          .filter((d) => d.versions.length > 0)
          .map((d) => ({ ...d, current: Math.min(d.current ?? 0, d.versions.length - 1) }))
          .slice(0, DRAWS_MAX)
        const b = p.brief && typeof p.brief === 'object' ? p.brief : undefined
        return { ...current, draws, brief: b && isDrawAspect(b.aspect) ? { ...emptyDrawBrief(), ...b } : current.brief }
      }
    }
  )
)
