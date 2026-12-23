import type { AskRequest, StreamEvent, StreamTarget } from '../../../shared/ai'
import { useLibrary } from '../store/library'

// Gửi yêu cầu và nhận câu trả lời hiện dần từ tiến trình chính.

export type StreamOutcome =
  | { ok: true; text: string; truncated: boolean; ms: number; model: string; conn: string; stopped: boolean }
  | { ok: false; error: string; text: string }

export interface StreamHandle {
  id: string
  done: Promise<StreamOutcome>
  stop: () => void
}

const listeners = new Map<string, (e: StreamEvent) => void>()
let unsubscribe: (() => void) | null = null

function ensureListener(): void {
  if (unsubscribe || !window.api) return
  unsubscribe = window.api.ai.onStream((e) => listeners.get(e.id)?.(e))
}

function newId(): string {
  return `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export function startStream(target: StreamTarget, request: AskRequest, onDelta: (piece: string, all: string) => void): StreamHandle {
  const id = newId()
  let text = ''
  let settle: (o: StreamOutcome) => void = () => undefined
  const done = new Promise<StreamOutcome>((resolve) => {
    settle = (o) => {
      listeners.delete(id)
      resolve(o)
    }
  })
  if (!window.api) {
    settle({ ok: false, error: 'Bản web chưa dùng khóa API.', text })
    return { id, done, stop: () => undefined }
  }
  ensureListener()
  listeners.set(id, (e) => {
    if (e.type === 'delta') {
      text += e.text
      onDelta(e.text, text)
    } else if (e.type === 'done') {
      // Cập nhật ngay khung Token đã dùng và chi phí ở thanh bên.
      void useLibrary.getState().refreshCost()
      settle({ ok: true, text: e.text || text, truncated: e.truncated, ms: e.ms, model: e.model, conn: e.conn, stopped: e.stopped })
    } else {
      settle({ ok: false, error: e.error, text })
    }
  })
  void window.api.ai.streamStart(id, target, request).then((r) => {
    if (!r.ok) settle({ ok: false, error: r.error, text })
  })
  return { id, done, stop: () => void window.api?.ai.streamStop(id) }
}
