import { useEffect, useState } from 'react'
import { AI_TASKS, type AiTask, type AskResult } from '../../../../shared/ai'
import type { WorkspaceId } from '../../../../shared/prompts'
import { copyText, hasApi } from '../../platform'
import { useAi } from '../../store/ai'
import { useUi } from '../../store/ui'

const TASK_OF: Record<WorkspaceId, AiTask> = { 'kich-ban': 'kich_ban', 'tieu-thuyet': 'tieu_thuyet', 'tao-anh': 'chuan_hoa', 'thiet-ke': 'phan_tich', code: 'code' }

const COMING: Record<WorkspaceId, string> = {
  'kich-ban': 'Ô hỏi nhanh để thử model đã chọn cho Viết kịch bản.',
  'tieu-thuyet': 'Ô hỏi nhanh để thử model đã chọn cho Viết tiểu thuyết.',
  'tao-anh': 'Ô hỏi nhanh để thử model đã chọn cho Chuẩn hoá prompt.',
  'thiet-ke': 'Ô hỏi nhanh để thử model đã chọn cho Phân tích ảnh, thiết kế.',
  code: 'Ô hỏi nhanh để thử model đã chọn cho Trợ lý code.'
}

/** Chế độ API ở giai đoạn 1: ô hỏi nhanh để thử model đã chọn cho việc của tab này. */
export function ApiView({ workspace }: { workspace: WorkspaceId }): React.JSX.Element {
  const task = TASK_OF[workspace]
  const status = useAi((s) => s.status)
  const refresh = useAi((s) => s.refresh)
  const setSection = useUi((s) => s.setSection)
  const [prompt, setPrompt] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<AskResult | null>(null)

  useEffect(() => {
    void refresh()
  }, [refresh])

  if (!hasApi()) {
    return (
      <section className="flex-1 rounded-xl border border-line bg-surface p-6">
        <p className="text-[13px] leading-relaxed text-ink">
          Bản web chưa dùng khóa API. Phần này làm ở giai đoạn 5. Hiện anh dùng chế độ Đăng nhập, hoặc mở app Windows.
        </p>
      </section>
    )
  }

  const choice = status?.tasks[task] ?? null
  const conn = choice ? status?.connections.find((c) => c.id === choice.conn) : undefined
  const ready = Boolean(choice && conn?.hasKey)
  const taskLabel = AI_TASKS.find((t) => t.id === task)?.label ?? ''

  const ask = async (): Promise<void> => {
    if (!window.api || !prompt.trim()) return
    setBusy(true)
    setResult(null)
    try {
      setResult(await window.api.ai.quickAsk(task, prompt))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="flex min-w-0 flex-1 flex-col gap-3 overflow-y-auto rounded-xl border border-line bg-surface p-5">
      <p className="text-[12px] leading-relaxed text-muted">{COMING[workspace]}</p>
      <div className="flex flex-wrap items-center gap-2 text-[13px]">
        <span className="text-muted">Việc {taskLabel.toLowerCase()} đang dùng:</span>
        {ready && choice && conn ? (
          <span className="font-semibold">
            {choice.model} qua {conn.name}
          </span>
        ) : (
          <span className="font-semibold text-danger">chưa chọn model hoặc chưa có khóa</span>
        )}
        <button type="button" onClick={() => setSection('cai-dat')} className="font-semibold text-accent hover:underline">
          Đổi trong Cài đặt
        </button>
      </div>
      <label htmlFor={`quick-${workspace}`} className="text-[13px] font-semibold">
        Hỏi nhanh để thử model
      </label>
      <textarea
        id={`quick-${workspace}`}
        rows={4}
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void ask()
        }}
        placeholder="Ví dụ: viết 3 câu mở đầu cho video về giữ ấm mùa đông"
        className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-[13px] placeholder:text-muted/70"
      />
      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={!ready || busy || !prompt.trim()}
          onClick={() => void ask()}
          className="rounded-lg bg-accent px-4 py-2 text-[13px] font-semibold text-on-accent hover:opacity-90 disabled:opacity-50"
        >
          {busy ? 'Đang chờ trả lời...' : 'Gửi (Ctrl+Enter)'}
        </button>
        <span className="text-[12px] text-muted">Mỗi lần gửi tốn tiền API; câu trả lời giới hạn khoảng 1.000 token.</span>
      </div>
      {result && !result.ok ? (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-[13px] text-danger">
          {result.error}
        </p>
      ) : null}
      {result && result.ok ? (
        <div className="rounded-lg border border-line bg-surface-2 p-3">
          <div className="mb-2 flex items-center gap-3 text-[12px] text-muted">
            <span>
              {result.model}, {(result.ms / 1000).toFixed(1)} giây{result.truncated ? ', bị cắt vì quá dài' : ''}
            </span>
            <button type="button" onClick={() => void copyText(result.text)} className="ml-auto font-semibold text-accent hover:underline">
              Chép
            </button>
          </div>
          <pre className="whitespace-pre-wrap break-words font-sans text-[13px] leading-relaxed text-ink">{result.text}</pre>
        </div>
      ) : null}
    </section>
  )
}
