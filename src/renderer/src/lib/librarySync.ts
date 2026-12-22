import { useEffect } from 'react'
import type { TextItemInput } from '../../../shared/library'
import { useDesign } from '../store/design'
import { useInbox } from '../store/inbox'
import { useLibrary } from '../store/library'
import { usePromptTool } from '../store/promptTool'
import { useScripts } from '../store/scripts'

// Tự lưu vào Thư viện: kịch bản (bản đang chọn), prompt đã chuẩn hoá, nội dung Hộp nhận.
// Chỉ gửi những gì đổi từ lần lưu trước, sau khi anh ngừng gõ khoảng 1,5 giây.

const SYNC_KEY = 'ai-studio-pcgx:da-luu-thu-vien'

function loadSynced(): Record<string, string> {
  try {
    const v = JSON.parse(localStorage.getItem(SYNC_KEY) ?? '{}') as unknown
    return v && typeof v === 'object' ? (v as Record<string, string>) : {}
  } catch {
    return {}
  }
}

function fingerprint(text: string, extra: string): string {
  let h = 0
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0
  return `${text.length}:${h}:${extra}`
}

function collect(): (TextItemInput & { sourceId: string })[] {
  const out: (TextItemInput & { sourceId: string })[] = []
  for (const d of useScripts.getState().docs) {
    const v = d.versions[d.current]
    if (v?.text.trim()) out.push({ kind: 'script', title: d.title, text: v.text, model: v.model, sourceId: d.id })
  }
  for (const r of usePromptTool.getState().results) {
    const text = r.promptVi ? `${r.prompt}\n\nBản dịch: ${r.promptVi}` : r.prompt
    out.push({ kind: 'prompt', title: r.description || r.prompt.slice(0, 80), text, model: r.model, sourceId: r.id })
  }
  const d = useDesign.getState()
  for (const a of d.analyses) {
    const text = [a.prompt, a.promptVi && `Bản dịch: ${a.promptVi}`, `Mô tả: ${a.description}`, a.texts.length ? `Chữ trong ảnh: ${a.texts.join(' | ')}` : '', a.palette.length ? `Màu: ${a.palette.join(', ')}` : '', a.layout && `Bố cục: ${a.layout}`, a.typography && `Kiểu chữ: ${a.typography}`]
      .filter(Boolean)
      .join('\n\n')
    out.push({ kind: 'prompt', title: `Phân tích ${a.mode === 'thiet-ke' ? 'mẫu thiết kế' : 'ảnh'}: ${a.description.slice(0, 60)}`, text, model: a.model, sourceId: a.id })
  }
  for (const r of d.remakes) {
    out.push({ kind: 'prompt', title: `Tái hiện mẫu: ${r.input.subject || r.prompt.slice(0, 60)}`, text: r.promptVi ? `${r.prompt}\n\nBản dịch: ${r.promptVi}` : r.prompt, model: r.model, sourceId: r.id })
  }
  for (const set of d.ideaSets) {
    set.ideas.forEach((idea, i) => {
      out.push({ kind: 'prompt', title: `Ý tưởng thiết kế: ${idea.title}`, text: [idea.prompt, idea.concept && `Ý tưởng: ${idea.concept}`, idea.layout && `Bố cục: ${idea.layout}`].filter(Boolean).join('\n\n'), model: set.model, sourceId: `${set.id}-${i}` })
    })
  }
  for (const i of useInbox.getState().items) {
    out.push({ kind: 'inbox', title: `${i.label}: ${i.summary}`, text: i.text, model: '', sourceId: `hn-${i.id}`.slice(0, 60) })
  }
  return out
}

export function useLibrarySync(): void {
  useEffect(() => {
    if (!window.api) return
    let timer: ReturnType<typeof setTimeout> | undefined
    let running = false
    const synced = loadSynced()
    const run = async (): Promise<void> => {
      if (running || !window.api) return
      running = true
      let changed = false
      try {
        for (const it of collect()) {
          const fp = fingerprint(it.text, it.title)
          if (synced[it.sourceId] === fp) continue
          const r = await window.api.library.upsertText(it)
          if (r.ok) {
            synced[it.sourceId] = fp
            changed = true
          }
        }
        if (changed) {
          localStorage.setItem(SYNC_KEY, JSON.stringify(synced))
          void useLibrary.getState().refresh()
        }
      } finally {
        running = false
      }
    }
    const schedule = (): void => {
      clearTimeout(timer)
      timer = setTimeout(() => void run(), 1500)
    }
    const offs = [useScripts.subscribe(schedule), usePromptTool.subscribe(schedule), useInbox.subscribe(schedule), useDesign.subscribe(schedule)]
    schedule()
    return () => {
      clearTimeout(timer)
      offs.forEach((off) => off())
    }
  }, [])
}
