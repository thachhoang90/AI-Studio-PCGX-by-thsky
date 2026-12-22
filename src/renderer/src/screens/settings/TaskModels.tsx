import { useState } from 'react'
import { AI_TASKS, type AiStatus, type AiTask } from '../../../../shared/ai'

/** Chọn kết nối và model cho từng việc. Chỉ liệt kê kết nối đã có khóa và đã tải danh sách model. */
export function TaskModels({ status, onChanged }: { status: AiStatus; onChanged: () => Promise<void> }): React.JSX.Element {
  const usable = status.connections.filter((c) => c.hasKey && c.models.length > 0)
  const [error, setError] = useState('')

  const choose = async (task: AiTask, value: string): Promise<void> => {
    const [conn, model] = value === '' ? ['', ''] : (value.split('|') as [string, string])
    const r = await window.api!.ai.setTask(task, conn, model)
    setError(r.ok ? '' : r.error)
    await onChanged()
  }

  if (usable.length === 0) {
    return <p className="text-[13px] text-muted">Lưu ít nhất một khóa và bấm Thử kết nối, rồi chọn model cho từng việc ở đây.</p>
  }

  return (
    <div className="space-y-3">
      {AI_TASKS.map((t) => {
        const choice = status.tasks[t.id]
        const value = choice ? `${choice.conn}|${choice.model}` : ''
        return (
          <label key={t.id} className="flex flex-wrap items-center gap-3 text-[13px]">
            <span className="w-48 font-semibold">
              {t.label}
              <span className="block text-[11px] font-normal text-muted">{t.note}</span>
            </span>
            <select
              value={value}
              onChange={(e) => void choose(t.id, e.target.value)}
              className="min-w-72 rounded-lg border border-line bg-surface px-2 py-1.5 text-[13px]"
            >
              <option value="">Chưa chọn</option>
              {usable.map((c) => (
                <optgroup key={c.id} label={c.name}>
                  {c.models
                    .filter((m) => m.category !== 'image')
                    .map((m) => (
                      <option key={m.id} value={`${c.id}|${m.id}`}>
                        {m.id}
                        {m.category === 'code' ? ' (nhóm code)' : ''}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </label>
        )
      })}
      <p className="text-[12px] leading-relaxed text-muted">
        Lần đầu tải danh sách, app gợi ý claude-sonnet-5-5 nếu có. Muốn so với GPT (gpt-6.1-sol), anh đổi ở ô Model ngay trên từng màn hình rồi bấm Đặt làm mặc định.
        Tạo ảnh dùng khóa Google (Gemini) chính thức.
      </p>
      {AI_TASKS.some((t) => status.tasks[t.id]?.conn.startsWith('relay-')) ? (
        <p className="rounded-lg bg-amber-50 p-2.5 text-[12px] leading-relaxed text-amber-900">
          Việc nào chọn model qua bên trung gian thì chữ anh gửi đi qua máy chủ của bên đó. Không gửi dữ liệu cá nhân, tài liệu nội bộ hay
          nội dung chưa công bố qua đường này; việc đó dùng khóa chính thức của hãng.
        </p>
      ) : null}
      {error ? <p className="text-[12px] text-danger">{error}</p> : null}
    </div>
  )
}
