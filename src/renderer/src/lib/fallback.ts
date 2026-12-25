import { pickFallbacks, type AiTask, type TaskChoice } from '../../../shared/ai'
import { useAi } from '../store/ai'
import type { StreamAttempt } from '../store/jobs'

/** Model chính (chọn ở ô Model hoặc mặc định trong Cài đặt) và tối đa 2 model dự phòng (bản 1.2.5). */
export function buildAttempts(task: AiTask, choice: TaskChoice | null): StreamAttempt[] {
  const status = useAi.getState().status
  const primary = choice ?? status?.tasks[task] ?? null
  const connName = (id: string): string => status?.connections.find((c) => c.id === id)?.name ?? id
  const first: StreamAttempt = {
    target: { task, ...(choice ? { conn: choice.conn, model: choice.model } : {}) },
    label: primary ? `${primary.model} (${connName(primary.conn)})` : 'model mặc định'
  }
  if (!status) return [first]
  return [first, ...pickFallbacks(task, status.connections, primary).map((p) => ({ target: { task, conn: p.conn, model: p.model }, label: p.label }))]
}
