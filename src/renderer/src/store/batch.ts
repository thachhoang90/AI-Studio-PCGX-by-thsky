import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { TaskChoice } from '../../../shared/ai'
import {
  BATCH_SYSTEM,
  QUOTA_HELP,
  buildBatchRequest,
  isQuotaError,
  parseBatchPrompts,
  quickPrompt,
  splitScenes,
  type BatchStyle,
  type SceneSource
} from '../../../shared/batch'
import { GEMINI_IMAGE_MODELS, IMAGE_PROMPT_MAX, isImageAspect } from '../../../shared/imageGen'
import { buildAttempts } from '../lib/fallback'
import { runStreamJobWithFallback } from './jobs'
import { useLibrary } from './library'
import { usePrefs } from './prefs'

// Tạo ảnh hàng loạt từ kịch bản (bản 1.2.8). Việc chạy nằm trong store nên chuyển thẻ hay mục vẫn chạy tiếp;
// danh sách cảnh, prompt và ảnh đã tạo được lưu trên máy, tắt app mở lại vẫn chạy tiếp được.

export type SceneStatus = 'cho' | 'dang' | 'xong' | 'loi'

export interface BatchScene extends SceneSource {
  include: boolean
  prompt: string
  promptVi: string
  /** Prompt do AI viết hay ghép nhanh từ mô tả. */
  byAi: boolean
  status: SceneStatus
  error: string
  images: string[]
}

const PROMPT_CHUNK = 8

interface BatchState {
  title: string
  sourceId: string
  style: BatchStyle
  perScene: number
  model: string
  scenes: BatchScene[]
  running: boolean
  writing: boolean
  stopAsked: boolean
  note: string
  error: string
  load: (text: string, title: string, sourceId: string) => number
  setStyle: (patch: Partial<BatchStyle>) => void
  setPerScene: (n: number) => void
  setModel: (m: string) => void
  updateScene: (no: number, patch: Partial<BatchScene>) => void
  setAll: (include: boolean) => void
  rebuildQuick: () => void
  writePrompts: (choice: TaskChoice | null) => Promise<void>
  run: (onlyNo?: number) => Promise<void>
  stop: () => void
  clear: () => void
}

const defaultStyle = (): BatchStyle => ({ style: '', characters: '', aspect: '16:9', withText: false })

export const useBatch = create<BatchState>()(
  persist(
    (set, get) => ({
      title: '',
      sourceId: '',
      style: defaultStyle(),
      perScene: 1,
      model: GEMINI_IMAGE_MODELS[0]!,
      scenes: [],
      running: false,
      writing: false,
      stopAsked: false,
      note: '',
      error: '',

      load: (text, title, sourceId) => {
        const found = splitScenes(text)
        const style = get().style
        set({
          title,
          sourceId,
          note: '',
          error: found.length ? '' : 'Chưa thấy cảnh nào. Kịch bản cần có dòng "## Cảnh 1", "## Cảnh 2"... như kịch bản app viết.',
          scenes: found.map((s) => ({ ...s, include: true, prompt: quickPrompt(s, style), promptVi: '', byAi: false, status: 'cho', error: '', images: [] }))
        })
        return found.length
      },
      setStyle: (patch) => set((s) => ({ style: { ...s.style, ...patch } })),
      setPerScene: (n) => set({ perScene: Math.max(1, Math.min(2, Math.round(n))) }),
      setModel: (model) => set({ model }),
      updateScene: (no, patch) => set((s) => ({ scenes: s.scenes.map((x) => (x.no === no ? { ...x, ...patch } : x)) })),
      setAll: (include) => set((s) => ({ scenes: s.scenes.map((x) => ({ ...x, include })) })),
      rebuildQuick: () => set((s) => ({ scenes: s.scenes.map((x) => (x.byAi ? x : { ...x, prompt: quickPrompt(x, s.style) })) })),

      writePrompts: async (choice) => {
        const s = get()
        const todo = s.scenes.filter((x) => x.include)
        if (!todo.length || s.writing) return
        set({ writing: true, error: '', note: '' })
        const notes: string[] = []
        let done = 0
        try {
          for (let i = 0; i < todo.length; i += PROMPT_CHUNK) {
            const chunk = todo.slice(i, i + PROMPT_CHUNK)
            set({ note: `AI đang viết prompt cho cảnh ${chunk[0]!.no} đến ${chunk[chunk.length - 1]!.no}...` })
            const r = await runStreamJobWithFallback(
              'hang-loat:prompt',
              buildAttempts('chuan_hoa', choice),
              { system: BATCH_SYSTEM, messages: [{ role: 'user', text: buildBatchRequest(chunk, get().style, get().title) }] },
              usePrefs.getState().waitSec
            )
            notes.push(...r.switches)
            if (!r.ok) {
              set({ error: `${r.error}${done ? ` Đã viết xong prompt cho ${done} cảnh.` : ''}` })
              return
            }
            if (r.stopped) {
              set({ note: `Đã dừng. Đã viết prompt cho ${done} cảnh.` })
              return
            }
            const parsed = parseBatchPrompts(
              r.text,
              chunk.map((x) => x.no)
            )
            for (const p of parsed) get().updateScene(p.no, { prompt: p.prompt.slice(0, IMAGE_PROMPT_MAX), promptVi: p.promptVi, byAi: true })
            done += parsed.length
            if (parsed.length < chunk.length) notes.push(`AI bỏ sót ${chunk.length - parsed.length} cảnh trong đợt này; các cảnh đó giữ prompt ghép nhanh.`)
          }
          set({ note: [`Đã viết prompt cho ${done} cảnh. Anh xem và sửa từng cảnh trước khi tạo ảnh.`, ...notes].join(' ') })
        } finally {
          set({ writing: false })
        }
      },

      run: async (onlyNo?: number): Promise<void> => {
        const api = window.api
        if (!api || get().running) return
        const { style, model, perScene } = get()
        if (!isImageAspect(style.aspect)) return
        const queue = get().scenes.filter((x) => (onlyNo === undefined ? x.include && x.status !== 'xong' : x.no === onlyNo))
        if (!queue.length) {
          set({ note: 'Không còn cảnh nào chờ tạo ảnh.' })
          return
        }
        set({ running: true, stopAsked: false, error: '', note: '' })
        let made = 0
        try {
          for (const sc of queue) {
            if (get().stopAsked) {
              set({ note: `Đã dừng sau ${made} ảnh. Bấm Chạy tiếp để tạo các cảnh còn lại.` })
              return
            }
            const cur = get().scenes.find((x) => x.no === sc.no)
            if (!cur || !cur.prompt.trim()) continue
            get().updateScene(sc.no, { status: 'dang', error: '' })
            const r = await api.images.generate({
              model,
              prompt: cur.prompt.trim().slice(0, IMAGE_PROMPT_MAX),
              aspect: style.aspect,
              count: perScene,
              refs: []
            })
            if (!r.ok) {
              get().updateScene(sc.no, { status: 'loi', error: r.error })
              if (isQuotaError(r.error)) {
                set({ error: QUOTA_HELP })
                return
              }
              continue
            }
            made += r.items.length
            const prev = get().scenes.find((x) => x.no === sc.no)?.images ?? []
            get().updateScene(sc.no, { status: 'xong', error: r.errors[0] ?? '', images: [...r.items.map((i) => i.id), ...prev].slice(0, 8) })
            void useLibrary.getState().refresh()
            void useLibrary.getState().refreshCost()
          }
          set({ note: `Xong: đã tạo ${made} ảnh, đã lưu vào Thư viện.` })
        } finally {
          set((s) => ({ running: false, stopAsked: false, scenes: s.scenes.map((x) => (x.status === 'dang' ? { ...x, status: 'cho' } : x)) }))
        }
      },
      stop: () => set({ stopAsked: true }),
      clear: () => set({ title: '', sourceId: '', scenes: [], note: '', error: '' })
    }),
    {
      name: 'ai-studio-pcgx:hang-loat',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ title: s.title, sourceId: s.sourceId, style: s.style, perScene: s.perScene, model: s.model, scenes: s.scenes }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<BatchState>
        const st = p.style && typeof p.style === 'object' ? p.style : defaultStyle()
        const str = (v: unknown, n: number): string => (typeof v === 'string' ? v.slice(0, n) : '')
        const scenes = Array.isArray(p.scenes)
          ? p.scenes
              .filter((x): x is BatchScene => !!x && typeof x === 'object' && typeof (x as BatchScene).no === 'number')
              .slice(0, 60)
              .map((x) => ({
                no: x.no,
                time: str(x.time, 40),
                visual: str(x.visual, 1500),
                voice: str(x.voice, 1500),
                onscreen: str(x.onscreen, 300),
                include: x.include !== false,
                prompt: str(x.prompt, IMAGE_PROMPT_MAX),
                promptVi: str(x.promptVi, 1000),
                byAi: x.byAi === true,
                status: (x.status === 'xong' || x.status === 'loi' ? x.status : 'cho') as SceneStatus,
                error: str(x.error, 600),
                images: Array.isArray(x.images) ? x.images.filter((i): i is string => typeof i === 'string' && /^[a-z0-9-]{3,60}$/.test(i)).slice(0, 8) : []
              }))
          : []
        return {
          ...current,
          title: str(p.title, 200),
          sourceId: str(p.sourceId, 80),
          style: {
            style: str(st.style, 600),
            characters: str(st.characters, 1200),
            aspect: isImageAspect(st.aspect) ? st.aspect : '16:9',
            withText: st.withText === true
          },
          perScene: p.perScene === 2 ? 2 : 1,
          model: typeof p.model === 'string' && GEMINI_IMAGE_MODELS.includes(p.model) ? p.model : current.model,
          scenes
        }
      }
    }
  )
)
