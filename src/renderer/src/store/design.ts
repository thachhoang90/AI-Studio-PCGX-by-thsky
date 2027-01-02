import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { AskImage } from '../../../shared/ai'
import { DESIGN_KINDS, type AnalyzeMode, type DesignIdea, type IdeaBrief, type ImageAnalysis, type RemakeInput } from '../../../shared/analysis'
import { PROMPT_PARTS, emptyParts, type StandardizedPrompt } from '../../../shared/promptTool'

// Phân tích ảnh và tab Thiết kế (bản 1.0.2): kết quả phân tích, prompt tái hiện, ý tưởng.
// Ảnh gốc cỡ đầy đủ chỉ giữ trong lúc app mở (không ghi vào bộ nhớ trình duyệt vì nặng); danh sách chỉ giữ ảnh nhỏ.

export interface AnalysisResult extends ImageAnalysis {
  id: string
  at: number
  model: string
  mode: AnalyzeMode
  focus: string
  /** Ảnh nhỏ để nhận ra trong danh sách (data URL JPEG, cạnh dài khoảng 200 điểm ảnh). */
  thumb: string
}

export interface RemakeResult extends StandardizedPrompt {
  id: string
  at: number
  model: string
  analysisId: string
  input: RemakeInput
}

export interface IdeaSet {
  id: string
  at: number
  model: string
  brief: IdeaBrief
  ideas: DesignIdea[]
}

export type ImageTab = 'prompt' | 'image' | 'analyze' | 'batch'
export type DesignTab = 'mau' | 'y-tuong' | 'ma' | 'image' | 'font'

const MAX = 20

interface DesignState {
  analyses: AnalysisResult[]
  activeAnalysis: Record<AnalyzeMode, string | null>
  remakes: RemakeResult[]
  ideaSets: IdeaSet[]
  remakeInput: RemakeInput
  brief: IdeaBrief
  imageTab: ImageTab
  designTab: DesignTab
  /** Ảnh gốc cỡ đầy đủ theo mã phân tích, chỉ trong phiên này. */
  originals: Record<string, AskImage>
  addAnalysis: (a: Omit<AnalysisResult, 'id' | 'at'>, original?: AskImage) => string
  setActiveAnalysis: (mode: AnalyzeMode, id: string | null) => void
  updateAnalysis: (id: string, patch: Partial<Pick<AnalysisResult, 'prompt'>>) => void
  removeAnalysis: (id: string) => void
  addRemake: (r: Omit<RemakeResult, 'id' | 'at'>) => void
  removeRemake: (id: string) => void
  addIdeas: (s: Omit<IdeaSet, 'id' | 'at'>) => void
  removeIdeas: (id: string) => void
  setRemakeInput: (patch: Partial<RemakeInput>) => void
  setBrief: (patch: Partial<IdeaBrief>) => void
  setImageTab: (t: ImageTab) => void
  setDesignTab: (t: DesignTab) => void
}

function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

const DEFAULT_REMAKE: RemakeInput = { newText: '', subject: '', colors: '', notes: '', closeness: 'giong', aspect: '4:5', target: 'gemini' }
const DEFAULT_BRIEF: IdeaBrief = { kind: 'youtube', topic: '', text: '', style: '', colors: '', audience: '', count: 4, aspect: '16:9', target: 'gemini' }

function str(v: unknown, max: number): string {
  return typeof v === 'string' ? v.slice(0, max) : ''
}

function arr(v: unknown, max: number): string[] {
  return Array.isArray(v)
    ? v
        .filter((x): x is string => typeof x === 'string')
        .map((x) => x.slice(0, 600))
        .slice(0, max)
    : []
}

function cleanAnalysis(v: unknown): AnalysisResult | null {
  const o = v !== null && typeof v === 'object' ? (v as Record<string, unknown>) : null
  if (!o || typeof o.id !== 'string' || typeof o.prompt !== 'string' || !o.prompt) return null
  const partsRaw = o.parts !== null && typeof o.parts === 'object' ? (o.parts as Record<string, unknown>) : {}
  const parts = emptyParts()
  for (const p of PROMPT_PARTS) parts[p.key] = str(partsRaw[p.key], 600)
  return {
    id: o.id,
    at: typeof o.at === 'number' ? o.at : 0,
    model: str(o.model, 120),
    mode: o.mode === 'thiet-ke' ? 'thiet-ke' : 'anh',
    focus: str(o.focus, 1000),
    thumb: typeof o.thumb === 'string' && o.thumb.startsWith('data:image/') && o.thumb.length < 120_000 ? o.thumb : '',
    description: str(o.description, 6000),
    prompt: str(o.prompt, 6000),
    promptVi: str(o.promptVi, 6000),
    parts,
    palette: arr(o.palette, 8).filter((c) => /^#[0-9a-f]{6}$/i.test(c)),
    texts: arr(o.texts, 30),
    layout: str(o.layout, 2000),
    typography: str(o.typography, 1000),
    negative: str(o.negative, 1000),
    notes: str(o.notes, 600)
  }
}

export const useDesign = create<DesignState>()(
  persist(
    (set) => ({
      analyses: [],
      activeAnalysis: { anh: null, 'thiet-ke': null },
      remakes: [],
      ideaSets: [],
      remakeInput: { ...DEFAULT_REMAKE },
      brief: { ...DEFAULT_BRIEF },
      imageTab: 'prompt',
      designTab: 'mau',
      originals: {},
      addAnalysis: (a, original) => {
        const id = newId('pt')
        set((s) => ({
          analyses: [{ ...a, id, at: Date.now() }, ...s.analyses].slice(0, MAX),
          activeAnalysis: { ...s.activeAnalysis, [a.mode]: id },
          originals: original ? { ...s.originals, [id]: original } : s.originals
        }))
        return id
      },
      setActiveAnalysis: (mode, id) => set((s) => ({ activeAnalysis: { ...s.activeAnalysis, [mode]: id } })),
      updateAnalysis: (id, patch) => set((s) => ({ analyses: s.analyses.map((a) => (a.id === id ? { ...a, ...patch } : a)) })),
      removeAnalysis: (id) =>
        set((s) => ({
          analyses: s.analyses.filter((a) => a.id !== id),
          activeAnalysis: {
            anh: s.activeAnalysis.anh === id ? null : s.activeAnalysis.anh,
            'thiet-ke': s.activeAnalysis['thiet-ke'] === id ? null : s.activeAnalysis['thiet-ke']
          }
        })),
      addRemake: (r) => set((s) => ({ remakes: [{ ...r, id: newId('th'), at: Date.now() }, ...s.remakes].slice(0, MAX) })),
      removeRemake: (id) => set((s) => ({ remakes: s.remakes.filter((r) => r.id !== id) })),
      addIdeas: (x) => set((s) => ({ ideaSets: [{ ...x, id: newId('yt'), at: Date.now() }, ...s.ideaSets].slice(0, 10) })),
      removeIdeas: (id) => set((s) => ({ ideaSets: s.ideaSets.filter((x) => x.id !== id) })),
      setRemakeInput: (patch) => set((s) => ({ remakeInput: { ...s.remakeInput, ...patch } })),
      setBrief: (patch) => set((s) => ({ brief: { ...s.brief, ...patch } })),
      setImageTab: (imageTab) => set({ imageTab }),
      setDesignTab: (designTab) => set({ designTab })
    }),
    {
      name: 'ai-studio-pcgx:thiet-ke',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        analyses: s.analyses,
        activeAnalysis: s.activeAnalysis,
        remakes: s.remakes,
        ideaSets: s.ideaSets,
        remakeInput: s.remakeInput,
        brief: s.brief,
        imageTab: s.imageTab,
        designTab: s.designTab
      }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<DesignState>
        const analyses = (Array.isArray(p.analyses) ? p.analyses : [])
          .map(cleanAnalysis)
          .filter((a): a is AnalysisResult => a !== null)
          .slice(0, MAX)
        const ids = new Set(analyses.map((a) => a.id))
        const pick = (v: unknown): string | null => (typeof v === 'string' && ids.has(v) ? v : null)
        const remakes = (Array.isArray(p.remakes) ? p.remakes : [])
          .filter((r): r is RemakeResult => !!r && typeof r.id === 'string' && typeof r.prompt === 'string' && !!r.input)
          .slice(0, MAX)
        const ideaSets = (Array.isArray(p.ideaSets) ? p.ideaSets : [])
          .filter((x): x is IdeaSet => !!x && typeof x.id === 'string' && Array.isArray(x.ideas) && !!x.brief)
          .slice(0, 10)
        const brief = { ...DEFAULT_BRIEF, ...(p.brief && typeof p.brief === 'object' ? p.brief : {}) }
        if (!DESIGN_KINDS.some((k) => k.id === brief.kind)) brief.kind = DEFAULT_BRIEF.kind
        return {
          ...current,
          analyses,
          activeAnalysis: { anh: pick(p.activeAnalysis?.anh), 'thiet-ke': pick(p.activeAnalysis?.['thiet-ke']) },
          remakes,
          ideaSets,
          remakeInput: { ...DEFAULT_REMAKE, ...(p.remakeInput && typeof p.remakeInput === 'object' ? p.remakeInput : {}) },
          brief,
          imageTab: p.imageTab === 'image' || p.imageTab === 'analyze' || p.imageTab === 'batch' ? p.imageTab : 'prompt',
          designTab: p.designTab === 'y-tuong' || p.designTab === 'ma' || p.designTab === 'image' || p.designTab === 'font' ? p.designTab : 'mau'
        }
      }
    }
  )
)
