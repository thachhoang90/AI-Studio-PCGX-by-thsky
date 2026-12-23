import { create } from 'zustand'
import type { TaskChoice } from '../../../shared/ai'
import {
  BIBLE_SYSTEM,
  CHECK_SYSTEM,
  MEMORY_SYSTEM,
  NOVEL_SYSTEM,
  OUTLINE_SYSTEM,
  applyMemory,
  buildBibleRequest,
  buildChapterRequest,
  buildCheckRequest,
  buildContinueRequest,
  buildMemoryRequest,
  buildOutlineRequest,
  buildReviseRequest,
  newNovel,
  newPartId,
  parseBible,
  parseCheck,
  parseMemory,
  parseOutline,
  splitChapterTitle,
  type ContinuityIssue,
  type Novel,
  type NovelMeta
} from '../../../shared/novel'
import { startStream, type StreamHandle } from '../lib/stream'

// Viết tiểu thuyết (bản 1.2.2). Truyện đang mở giữ ở đây và tự lưu sau mỗi thay đổi.
// Việc gọi AI chạy trong store, nên chuyển qua lại giữa Kinh thư, Dàn ý, các chương không làm dừng việc đang chạy.

export type NovelView = 'kinh-thu' | 'nhan-vat' | 'dan-y' | 'mach-truyen' | `chuong:${string}`

export type JobKind = 'kinh-thu' | 'dan-y' | 'viet' | 'viet-tiep' | 'sua' | 'ghi-nho' | 'soat'

export interface NovelJob {
  kind: JobKind
  planId?: string
  chars: number
  handle: StreamHandle
}

const JOB_LABEL: Record<JobKind, string> = {
  'kinh-thu': 'Đang dựng kinh thư',
  'dan-y': 'Đang lập dàn ý',
  viet: 'Đang viết chương',
  'viet-tiep': 'Đang viết tiếp chương',
  sua: 'Đang sửa chương',
  'ghi-nho': 'Đang ghi nhớ mạch truyện',
  soat: 'Đang soát liền mạch'
}

export function jobLabel(j: NovelJob): string {
  return `${JOB_LABEL[j.kind]} (${j.chars} ký tự)`
}

interface NovelState {
  list: NovelMeta[]
  current: Novel | null
  view: NovelView
  choice: TaskChoice | null
  autoRemember: boolean
  job: NovelJob | null
  error: string
  note: string
  saveError: string
  /** Bản trước khi sửa bằng AI, để hoàn tác một lần. Chỉ trong phiên này. */
  undo: Record<string, string>
  checks: Record<string, { issues: ContinuityIssue[]; verdict: string }>
  refreshList: () => Promise<void>
  open: (id: string) => Promise<void>
  create: (title: string) => Promise<void>
  remove: (id: string) => Promise<void>
  setView: (v: NovelView) => void
  setChoice: (c: TaskChoice | null) => void
  setAutoRemember: (on: boolean) => void
  mutate: (fn: (n: Novel) => Novel) => void
  clearMessages: () => void
  stop: () => void
  runBible: (idea: string) => Promise<void>
  runOutline: (count: number, notes: string) => Promise<void>
  writeChapter: (planId: string, notes: string) => Promise<void>
  continueChapter: (planId: string) => Promise<void>
  reviseChapter: (planId: string, instruction: string) => Promise<void>
  undoRevision: (planId: string) => void
  remember: (planId: string) => Promise<void>
  check: (planId: string) => Promise<void>
}

const LS_KEY = 'ai-studio-pcgx:tieu-thuyet'

function loadPrefs(): { activeId: string | null; view: NovelView; autoRemember: boolean } {
  try {
    const p = JSON.parse(localStorage.getItem(LS_KEY) ?? '{}') as Record<string, unknown>
    const view =
      typeof p['view'] === 'string' && /^(kinh-thu|nhan-vat|dan-y|mach-truyen|chuong:[a-z]{2,4}-[a-z0-9]{4,30})$/.test(p['view'])
        ? (p['view'] as NovelView)
        : 'kinh-thu'
    return { activeId: typeof p['activeId'] === 'string' ? p['activeId'] : null, view, autoRemember: p['autoRemember'] !== false }
  } catch {
    return { activeId: null, view: 'kinh-thu', autoRemember: true }
  }
}

function savePrefs(s: { current: Novel | null; view: NovelView; autoRemember: boolean }): void {
  localStorage.setItem(LS_KEY, JSON.stringify({ activeId: s.current?.id ?? null, view: s.view, autoRemember: s.autoRemember }))
}

let saveTimer: ReturnType<typeof setTimeout> | null = null
let pending: Novel | null = null

async function flush(set: (p: Partial<NovelState>) => void): Promise<void> {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = null
  const n = pending
  pending = null
  if (!n || !window.api) return
  const r = await window.api.novels.save(n)
  set({ saveError: r.ok ? '' : r.error })
}

const prefs = loadPrefs()

export const useNovel = create<NovelState>()((set, get) => {
  const scheduleSave = (n: Novel, now = false): void => {
    pending = n
    if (saveTimer) clearTimeout(saveTimer)
    saveTimer = setTimeout(() => void flush(set), now ? 0 : 700)
  }

  /** Gọi AI việc Viết tiểu thuyết; trả về chữ nhận được, hoặc null nếu lỗi hay bị dừng (lỗi ghi vào error). */
  const ask = async (
    kind: JobKind,
    system: string,
    text: string,
    opts: { planId?: string; maxTokens?: number; onDelta?: (all: string) => void } = {}
  ): Promise<{ text: string; truncated: boolean; stopped: boolean } | null> => {
    if (get().job) {
      set({ error: 'Đang có một việc chạy. Anh đợi xong hoặc bấm Dừng.' })
      return null
    }
    const choice = get().choice
    const handle = startStream(
      { task: 'tieu_thuyet', ...(choice ? { conn: choice.conn, model: choice.model } : {}) },
      { system, messages: [{ role: 'user', text }], ...(opts.maxTokens ? { maxTokens: opts.maxTokens } : {}) },
      (_p, all) => {
        set((s) => (s.job ? { job: { ...s.job, chars: all.length } } : {}))
        opts.onDelta?.(all)
      }
    )
    set({ job: { kind, ...(opts.planId ? { planId: opts.planId } : {}), chars: 0, handle }, error: '', note: '' })
    const r = await handle.done
    set({ job: null })
    if (!r.ok) {
      set({ error: r.error })
      return null
    }
    return { text: r.text, truncated: r.truncated, stopped: r.stopped }
  }

  const setChapterText = (planId: string, text: string, save = false): void => {
    const n = get().current
    if (!n) return
    const prev = n.chapters[planId]
    const next: Novel = {
      ...n,
      updatedAt: Date.now(),
      chapters: { ...n.chapters, [planId]: { summary: prev?.summary ?? '', oneLine: prev?.oneLine ?? '', text, remembered: false, updatedAt: Date.now() } }
    }
    set({ current: next })
    scheduleSave(next, save)
  }

  const indexOf = (planId: string): number => get().current?.plans.findIndex((p) => p.id === planId) ?? -1

  return {
    list: [],
    current: null,
    view: prefs.view,
    choice: null,
    autoRemember: prefs.autoRemember,
    job: null,
    error: '',
    note: '',
    saveError: '',
    undo: {},
    checks: {},

    refreshList: async () => {
      const list = (await window.api?.novels.list()) ?? []
      set({ list })
      if (!get().current) {
        const id = prefs.activeId && list.some((m) => m.id === prefs.activeId) ? prefs.activeId : list[0]?.id
        if (id) await get().open(id)
      }
    },

    open: async (id) => {
      await flush(set)
      const n = (await window.api?.novels.load(id)) ?? null
      const view = get().view
      const keepView = n && view.startsWith('chuong:') ? n.plans.some((p) => `chuong:${p.id}` === view) : true
      set({ current: n, view: keepView ? view : 'kinh-thu', undo: {}, checks: {}, error: '', note: '' })
      savePrefs(get())
    },

    create: async (title) => {
      await flush(set)
      const n = newNovel(title.trim())
      const r = await window.api?.novels.save(n)
      if (r && !r.ok) return set({ error: r.error })
      set({ current: n, view: 'kinh-thu', undo: {}, checks: {} })
      savePrefs(get())
      await get().refreshList()
    },

    remove: async (id) => {
      if (get().current?.id === id) {
        pending = null
        set({ current: null })
      }
      await window.api?.novels.remove(id)
      await get().refreshList()
      savePrefs(get())
    },

    setView: (view) => {
      set({ view, error: '', note: '' })
      savePrefs(get())
    },
    setChoice: (choice) => set({ choice }),
    setAutoRemember: (autoRemember) => {
      set({ autoRemember })
      savePrefs(get())
    },

    mutate: (fn) => {
      const n = get().current
      if (!n) return
      const next = { ...fn(n), updatedAt: Date.now() }
      set({ current: next })
      scheduleSave(next)
    },

    clearMessages: () => set({ error: '', note: '' }),
    stop: () => get().job?.handle.stop(),

    runBible: async (idea) => {
      const n = get().current
      if (!n) return
      const r = await ask('kinh-thu', BIBLE_SYSTEM, buildBibleRequest(idea, n.bible), { maxTokens: 8000 })
      if (!r || r.stopped) return
      const d = parseBible(r.text)
      if (!d) return set({ error: 'Model không trả về kinh thư đúng khuôn. Anh thử lại hoặc chọn model khác.' })
      get().mutate((cur) => {
        const bible = { ...cur.bible }
        for (const [k, v] of Object.entries(d.bible) as [keyof typeof bible, string][]) {
          if (k === 'chapterWords') continue
          if (!String(bible[k] ?? '').trim()) (bible as Record<string, unknown>)[k] = v
        }
        const names = new Set(cur.characters.map((c) => c.name.toLowerCase()))
        const added = d.characters.filter((c) => !names.has(c.name.toLowerCase())).map((c) => ({ ...c, id: newPartId('nv'), state: '' }))
        return { ...cur, bible, characters: [...cur.characters, ...added] }
      })
      set({ note: 'Đã điền kinh thư. Ô nào anh đã viết thì app giữ nguyên chữ của anh.' })
    },

    runOutline: async (count, notes) => {
      const n = get().current
      if (!n) return
      const r = await ask('dan-y', OUTLINE_SYSTEM, buildOutlineRequest(n, count, notes), { maxTokens: 10000 })
      if (!r || r.stopped) return
      const plans = parseOutline(r.text)
      if (!plans.length) return set({ error: 'Model không trả về dàn ý đúng khuôn. Anh thử lại hoặc chọn model khác.' })
      get().mutate((cur) => ({ ...cur, plans: [...cur.plans, ...plans] }))
      set({ note: `Đã thêm dàn ý ${plans.length} chương.${r.truncated ? ' Câu trả lời bị cắt, có thể thiếu vài chương cuối.' : ''}` })
    },

    writeChapter: async (planId, notes) => {
      const n = get().current
      const i = indexOf(planId)
      if (!n || i < 0) return
      const before = n.chapters[planId]?.text ?? ''
      if (before.trim()) set({ undo: { ...get().undo, [planId]: before } })
      let text = ''
      const r = await ask('viet', NOVEL_SYSTEM, buildChapterRequest(n, i, { notes }), {
        planId,
        onDelta: (all) => setChapterText(planId, all)
      })
      if (!r) return
      text = r.text
      setChapterText(planId, text, true)
      // Chạm trần độ dài: tự viết tiếp tối đa 2 lần để chương trọn vẹn.
      let tries = 0
      let truncated = r.truncated
      while (truncated && !r.stopped && tries < 2) {
        tries++
        const more = await ask('viet-tiep', NOVEL_SYSTEM, buildContinueRequest(get().current!, i, text), {
          planId,
          onDelta: (all) => setChapterText(planId, `${text}\n\n${all}`)
        })
        if (!more) return
        text = `${text.trim()}\n\n${more.text.trim()}`
        setChapterText(planId, text, true)
        truncated = more.truncated && !more.stopped
        if (more.stopped) return
      }
      if (r.stopped) return set({ note: 'Đã dừng; phần đã viết vẫn giữ.' })
      const { title } = splitChapterTitle(text)
      if (title && !get().current?.plans[i]?.title) get().mutate((cur) => ({ ...cur, plans: cur.plans.map((p) => (p.id === planId ? { ...p, title } : p)) }))
      if (get().autoRemember) await get().remember(planId)
    },

    continueChapter: async (planId) => {
      const n = get().current
      const i = indexOf(planId)
      const text = n?.chapters[planId]?.text ?? ''
      if (!n || i < 0 || !text.trim()) return
      const r = await ask('viet-tiep', NOVEL_SYSTEM, buildContinueRequest(n, i, text), {
        planId,
        onDelta: (all) => setChapterText(planId, `${text.trim()}\n\n${all}`)
      })
      if (!r) return
      setChapterText(planId, `${text.trim()}\n\n${r.text.trim()}`, true)
      if (r.truncated) set({ note: 'Câu trả lời lại chạm trần độ dài; bấm Viết tiếp nếu chương chưa xong.' })
    },

    reviseChapter: async (planId, instruction) => {
      const n = get().current
      const i = indexOf(planId)
      const text = n?.chapters[planId]?.text ?? ''
      if (!n || i < 0 || !text.trim() || !instruction.trim()) return
      const r = await ask('sua', NOVEL_SYSTEM, buildReviseRequest(n, i, text, instruction), { planId })
      if (!r || r.stopped) return
      if (r.truncated) return set({ error: 'Bản sửa bị cắt vì quá dài nên app giữ bản cũ. Anh sửa từng đoạn nhỏ hơn.' })
      set({ undo: { ...get().undo, [planId]: text } })
      setChapterText(planId, r.text.trim(), true)
      set({ note: 'Đã thay bằng bản sửa. Bấm Hoàn tác để lấy lại bản trước.' })
      if (get().autoRemember) await get().remember(planId)
    },

    undoRevision: (planId) => {
      const prev = get().undo[planId]
      if (prev === undefined) return
      const { [planId]: _, ...rest } = get().undo
      set({ undo: rest })
      setChapterText(planId, prev, true)
    },

    remember: async (planId) => {
      const n = get().current
      const i = indexOf(planId)
      const text = n?.chapters[planId]?.text ?? ''
      if (!n || i < 0 || !text.trim()) return
      const r = await ask('ghi-nho', MEMORY_SYSTEM, buildMemoryRequest(n, i, text), { planId, maxTokens: 4000 })
      if (!r || r.stopped) return
      const m = parseMemory(r.text)
      if (!m) return set({ error: 'Chưa ghi nhớ được: model không trả về đúng khuôn. Anh bấm Ghi nhớ mạch truyện để thử lại.' })
      const cur = get().current
      if (!cur || cur.id !== n.id) return
      const next = applyMemory(cur, planId, m)
      set({
        current: next,
        note: `Đã ghi nhớ chương ${i + 1}: tóm tắt, tình trạng nhân vật, ${m.facts.length} sự thật, ${m.opened.length} tuyến mới, ${m.closed.length} tuyến khép lại.`
      })
      scheduleSave(next, true)
    },

    check: async (planId) => {
      const n = get().current
      const i = indexOf(planId)
      const text = n?.chapters[planId]?.text ?? ''
      if (!n || i < 0 || !text.trim()) return
      const r = await ask('soat', CHECK_SYSTEM, buildCheckRequest(n, i, text), { planId, maxTokens: 5000 })
      if (!r || r.stopped) return
      const c = parseCheck(r.text)
      if (!c) return set({ error: 'Model không trả về kết quả soát đúng khuôn. Anh thử lại.' })
      set({ checks: { ...get().checks, [planId]: c } })
    }
  }
})

/** Lưu ngay khi đóng app hay tải lại trang, để không mất vài trăm mili giây cuối. */
window.addEventListener('beforeunload', () => {
  if (pending && window.api) void window.api.novels.save(pending)
})
