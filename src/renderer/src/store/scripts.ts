import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { emptyBrief, isScriptKind, scriptTitle, type ScriptBrief } from '../../../shared/script'

// Kịch bản viết bằng API: mỗi kịch bản giữ các bản đã viết và đã sửa, để quay lại bản cũ.
// Lưu trên máy (giai đoạn 3 chuyển vào Thư viện).

export interface ScriptVersion {
  text: string
  at: number
  model: string
  /** "Bản đầu", yêu cầu sửa của anh, hoặc "Anh tự sửa". */
  note: string
}

export interface ScriptDoc {
  id: string
  title: string
  brief: ScriptBrief
  /** Câu lệnh đã gửi lần đầu, dùng lại khi sửa qua trò chuyện. */
  briefPrompt: string
  versions: ScriptVersion[]
  current: number
  createdAt: number
  updatedAt: number
}

export const MAX_SCRIPTS = 30
export const MAX_VERSIONS = 30
const TEXT_MAX = 200_000

interface ScriptsState {
  docs: ScriptDoc[]
  activeId: string | null
  draft: ScriptBrief
  setDraft: (patch: Partial<ScriptBrief>) => void
  create: (brief: ScriptBrief, briefPrompt: string, text: string, model: string, note: string, now?: number) => string
  addVersion: (id: string, text: string, model: string, note: string, now?: number) => void
  setCurrent: (id: string, index: number) => void
  editCurrent: (id: string, text: string, now?: number) => void
  setActive: (id: string | null) => void
  remove: (id: string) => void
}

function newId(now: number): string {
  return `kb-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

function patchDoc(docs: ScriptDoc[], id: string, fn: (d: ScriptDoc) => ScriptDoc): ScriptDoc[] {
  return docs.map((d) => (d.id === id ? fn(d) : d))
}

function isVersion(v: unknown): v is ScriptVersion {
  const o = v as Record<string, unknown> | null
  return !!o && typeof o.text === 'string' && o.text.length <= TEXT_MAX && typeof o.at === 'number' && typeof o.model === 'string' && typeof o.note === 'string'
}

function cleanBrief(v: unknown): ScriptBrief {
  const o = v !== null && typeof v === 'object' ? (v as Record<string, unknown>) : {}
  const s = (k: string): string => (typeof o[k] === 'string' ? (o[k] as string).slice(0, 5000) : '')
  return {
    kind: isScriptKind(o.kind) ? o.kind : 'video-ngan',
    topic: s('topic'),
    length: s('length'),
    audience: s('audience'),
    tone: s('tone'),
    notes: s('notes')
  }
}

function cleanDoc(v: unknown): ScriptDoc | null {
  const o = v as Record<string, unknown> | null
  if (!o || typeof o.id !== 'string' || typeof o.title !== 'string' || typeof o.briefPrompt !== 'string') return null
  const versions = Array.isArray(o.versions) ? o.versions.filter(isVersion).slice(-MAX_VERSIONS) : []
  if (versions.length === 0) return null
  const current = typeof o.current === 'number' && o.current >= 0 && o.current < versions.length ? o.current : versions.length - 1
  return {
    id: o.id,
    title: o.title.slice(0, 120),
    brief: cleanBrief(o.brief),
    briefPrompt: o.briefPrompt.slice(0, 20_000),
    versions,
    current,
    createdAt: typeof o.createdAt === 'number' ? o.createdAt : 0,
    updatedAt: typeof o.updatedAt === 'number' ? o.updatedAt : 0
  }
}

export const useScripts = create<ScriptsState>()(
  persist(
    (set) => ({
      docs: [],
      activeId: null,
      draft: emptyBrief(),
      setDraft: (patch) => set((s) => ({ draft: { ...s.draft, ...patch } })),
      create: (brief, briefPrompt, text, model, note, now = Date.now()) => {
        const id = newId(now)
        const doc: ScriptDoc = {
          id,
          title: scriptTitle(text, brief.topic),
          brief,
          briefPrompt,
          versions: [{ text, at: now, model, note }],
          current: 0,
          createdAt: now,
          updatedAt: now
        }
        set((s) => ({ docs: [doc, ...s.docs].slice(0, MAX_SCRIPTS), activeId: id }))
        return id
      },
      addVersion: (id, text, model, note, now = Date.now()) =>
        set((s) => ({
          docs: patchDoc(s.docs, id, (d) => {
            const versions = [...d.versions, { text, at: now, model, note }].slice(-MAX_VERSIONS)
            return { ...d, versions, current: versions.length - 1, title: scriptTitle(text, d.title), updatedAt: now }
          })
        })),
      setCurrent: (id, index) => set((s) => ({ docs: patchDoc(s.docs, id, (d) => (index >= 0 && index < d.versions.length ? { ...d, current: index } : d)) })),
      editCurrent: (id, text, now = Date.now()) =>
        set((s) => ({
          docs: patchDoc(s.docs, id, (d) => {
            const v = d.versions[d.current]
            if (!v || v.text === text || text.length > TEXT_MAX) return d
            // Anh tự sửa trên bản do AI viết thì tách thành bản mới, để còn quay lại bản của AI.
            if (v.note !== 'Anh tự sửa') {
              const versions = [...d.versions, { text, at: now, model: v.model, note: 'Anh tự sửa' }].slice(-MAX_VERSIONS)
              return { ...d, versions, current: versions.length - 1, updatedAt: now }
            }
            const versions = d.versions.map((x, i) => (i === d.current ? { ...x, text, at: now } : x))
            return { ...d, versions, title: scriptTitle(text, d.title), updatedAt: now }
          })
        })),
      setActive: (id) => set({ activeId: id }),
      remove: (id) => set((s) => ({ docs: s.docs.filter((d) => d.id !== id), activeId: s.activeId === id ? null : s.activeId }))
    }),
    {
      name: 'ai-studio-pcgx:kich-ban',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ docs: s.docs, activeId: s.activeId, draft: s.draft }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<ScriptsState>
        const docs = Array.isArray(p.docs)
          ? p.docs
              .map(cleanDoc)
              .filter((d): d is ScriptDoc => d !== null)
              .slice(0, MAX_SCRIPTS)
          : []
        const activeId = typeof p.activeId === 'string' && docs.some((d) => d.id === p.activeId) ? p.activeId : null
        return { ...current, docs, activeId, draft: cleanBrief(p.draft) }
      }
    }
  )
)
