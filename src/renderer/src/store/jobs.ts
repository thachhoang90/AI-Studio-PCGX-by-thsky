import { useCallback } from 'react'
import { create } from 'zustand'
import type { AskRequest, StreamTarget } from '../../../shared/ai'
import { startStream, type StreamHandle, type StreamOutcome } from '../lib/stream'

// Việc gọi AI chạy ngầm (bản 1.2.3). Trước đây mỗi màn hình giữ việc đang chạy trong chính nó, nên chuyển thẻ
// hay chuyển mục là việc bị dừng và mất kết quả. Nay việc, chữ đang hiện dần, lời báo và các ô anh vừa nhập
// nằm ở đây: rời màn hình việc vẫn chạy, quay lại thấy đúng tiến độ hoặc kết quả.

export interface Job {
  /** Không có với việc không dừng được giữa chừng (tạo ảnh). */
  handle?: StreamHandle
  text: string
  startedAt: number
  meta: Record<string, string>
  /** Bản 1.2.5: lúc nhận chữ gần nhất (hoặc lúc bắt đầu lượt hiện tại), để biết việc có đang treo không. */
  lastAt?: number
  /** Model đang chạy, khi app biết trước. */
  model?: string
  /** Các model dự phòng còn lại, theo thứ tự sẽ thử. */
  next?: string[]
  /** Các lần đã đổi model, để hiện cho anh. */
  switches?: string[]
  /** Giây chờ chữ đầu tiên trước khi đổi model (0 là không tự đổi). */
  waitSec?: number
}

interface JobsState {
  jobs: Record<string, Job>
  values: Record<string, unknown>
}

export const useJobs = create<JobsState>()(() => ({ jobs: {}, values: {} }))

function setJob(key: string, job: Job | null): void {
  useJobs.setState((s) => {
    const jobs = { ...s.jobs }
    if (job) jobs[key] = job
    else delete jobs[key]
    return { jobs }
  })
}

/** Gửi yêu cầu AI dưới tên key; chạy tiếp kể cả khi màn hình gọi nó đã đóng. */
export async function runStreamJob(key: string, target: StreamTarget, request: AskRequest, meta: Record<string, string> = {}): Promise<StreamOutcome> {
  if (useJobs.getState().jobs[key]) return { ok: false, error: 'Việc này đang chạy. Anh đợi xong hoặc bấm Dừng.', text: '' }
  const handle = startStream(target, request, (_p, all) =>
    useJobs.setState((s) => (s.jobs[key] ? { jobs: { ...s.jobs, [key]: { ...s.jobs[key]!, text: all } } } : {}))
  )
  setJob(key, { handle, text: '', startedAt: Date.now(), meta })
  try {
    return await handle.done
  } finally {
    setJob(key, null)
  }
}

/** Việc không phải luồng chữ (tạo ảnh): chỉ đánh dấu đang chạy để quay lại vẫn thấy. */
export async function runPlainJob<T>(key: string, fn: () => Promise<T>, meta: Record<string, string> = {}): Promise<T | null> {
  if (useJobs.getState().jobs[key]) return null
  setJob(key, { text: '', startedAt: Date.now(), meta })
  try {
    return await fn()
  } finally {
    setJob(key, null)
  }
}

export interface StreamAttempt {
  target: StreamTarget
  /** Tên model hiện cho anh, ví dụ "gpt-6.1-sol (KingOfAPI)". */
  label: string
}

export type FallbackOutcome = StreamOutcome & { switches: string[] }

/**
 * Như runStreamJob, thêm tự đổi model (bản 1.2.5): sau waitSec giây chưa nhận chữ nào, hoặc đang viết mà đứng
 * im quá waitSec giây, hoặc model báo lỗi khi chưa viết gì, app dừng lượt đó và gửi lại cho model dự phòng kế tiếp.
 * waitSec = 0 thì không tự đổi.
 */
export async function runStreamJobWithFallback(
  key: string,
  attempts: StreamAttempt[],
  request: AskRequest,
  waitSec: number,
  meta: Record<string, string> = {}
): Promise<FallbackOutcome> {
  if (useJobs.getState().jobs[key]) return { ok: false, error: 'Việc này đang chạy. Anh đợi xong hoặc bấm Dừng.', text: '', switches: [] }
  if (!attempts.length) return { ok: false, error: 'Chưa có model để gửi.', text: '', switches: [] }
  const switches: string[] = []
  let current: StreamHandle | null = null
  let userStopped = false
  const startedAt = Date.now()
  const wrapper: StreamHandle = {
    id: `fb-${startedAt}`,
    done: Promise.resolve({ ok: false, error: '', text: '' }),
    stop: () => {
      userStopped = true
      current?.stop()
    }
  }
  const patch = (p: Partial<Job>): void => useJobs.setState((s) => (s.jobs[key] ? { jobs: { ...s.jobs, [key]: { ...s.jobs[key]!, ...p } } } : {}))
  setJob(key, { handle: wrapper, text: '', startedAt, meta, lastAt: startedAt, waitSec, switches })
  try {
    for (let i = 0; i < attempts.length; i++) {
      const a = attempts[i]!
      const rest = attempts.slice(i + 1).map((x) => x.label)
      let lastAt = Date.now()
      let got = 0
      patch({ text: '', lastAt, model: a.label, next: rest, switches: [...switches] })
      const handle = startStream(a.target, request, (_p, all) => {
        lastAt = Date.now()
        got = all.length
        patch({ text: all, lastAt })
      })
      current = handle
      let stalled = false
      const timer =
        waitSec > 0 && rest.length
          ? setInterval(() => {
              if (Date.now() - lastAt > waitSec * 1000) {
                stalled = true
                handle.stop()
              }
            }, 1000)
          : null
      const r = await handle.done
      if (timer) clearInterval(timer)
      if (userStopped) return { ...r, switches }
      const next = attempts[i + 1]
      if (stalled && next) {
        switches.push(
          `${a.label} ${got ? `đứng im quá ${waitSec} giây khi đang viết` : `không trả chữ nào sau ${waitSec} giây`}, app chuyển sang ${next.label}.`
        )
        continue
      }
      if (!r.ok && !r.text && next) {
        switches.push(`${a.label} báo lỗi (${r.error.slice(0, 120)}), app chuyển sang ${next.label}.`)
        continue
      }
      return { ...r, switches }
    }
    return { ok: false, error: 'Không model nào trả lời.', text: '', switches }
  } finally {
    setJob(key, null)
  }
}

export function stopJob(key: string): void {
  useJobs.getState().jobs[key]?.handle?.stop()
}

export function useJob(key: string): Job | null {
  return useJobs((s) => s.jobs[key] ?? null)
}

export function getSessionValue<T>(key: string, initial: T): T {
  const v = useJobs.getState().values
  return key in v ? (v[key] as T) : initial
}

export function setSessionValue<T>(key: string, value: T): void {
  useJobs.setState((s) => ({ values: { ...s.values, [key]: value } }))
}

/** Như useState nhưng giữ giá trị trong lúc app mở, kể cả khi màn hình đóng rồi mở lại. */
export function useSessionState<T>(key: string, initial: T): [T, (v: T | ((prev: T) => T)) => void] {
  const value = useJobs((s) => (key in s.values ? (s.values[key] as T) : initial))
  const set = useCallback(
    (v: T | ((prev: T) => T)) => {
      const prev = getSessionValue(key, initial)
      setSessionValue(key, typeof v === 'function' ? (v as (p: T) => T)(prev) : v)
    },
    // initial chỉ dùng khi chưa có giá trị; key đổi thì dùng ô khác.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key]
  )
  return [value, set]
}
