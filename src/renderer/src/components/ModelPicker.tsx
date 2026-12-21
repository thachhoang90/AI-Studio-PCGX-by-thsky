import { useEffect } from 'react'
import type { AiTask, TaskChoice } from '../../../shared/ai'
import { useAi } from '../store/ai'
import { useUi } from '../store/ui'

/**
 * Chọn model cho lần gửi này. Mặc định là model đã chọn cho việc trong Cài đặt;
 * chọn model khác để so sánh thì không đổi mặc định, trừ khi bấm Đặt làm mặc định.
 */
export function ModelPicker({
  task,
  value,
  onChange
}: {
  task: AiTask
  value: TaskChoice | null
  onChange: (choice: TaskChoice | null) => void
}): React.JSX.Element {
  const status = useAi((s) => s.status)
  const refresh = useAi((s) => s.refresh)
  const setSection = useUi((s) => s.setSection)

  useEffect(() => {
    void refresh()
  }, [refresh])

  const usable = status?.connections.filter((c) => c.hasKey && c.models.length > 0) ?? []
  const def = status?.tasks[task] ?? null
  const chosen = value ?? def
  const conn = chosen ? status?.connections.find((c) => c.id === chosen.conn) : undefined
  const ready = Boolean(chosen && conn?.hasKey)

  if (!status) return <span className="text-[12px] text-muted">Đang tải model...</span>
  if (usable.length === 0) {
    return (
      <span className="text-[12px] text-danger">
        Chưa có khóa API dùng được.{' '}
        <button type="button" onClick={() => setSection('cai-dat')} className="font-semibold text-accent hover:underline">
          Vào Cài đặt khóa API
        </button>
      </span>
    )
  }

  const encoded = value ? `${value.conn}|${value.model}` : ''
  const setDefault = async (): Promise<void> => {
    if (!value || !window.api) return
    await window.api.ai.setTask(task, value.conn, value.model)
    await refresh()
    onChange(null)
  }

  return (
    <div className="flex flex-wrap items-center gap-2 text-[12px]">
      <label className="flex items-center gap-2">
        <span className="text-muted">Model</span>
        <select
          value={encoded}
          onChange={(e) => {
            const v = e.target.value
            if (!v) return onChange(null)
            const [c, m] = v.split('|') as [string, string]
            onChange({ conn: c, model: m })
          }}
          className="max-w-72 rounded-lg border border-line bg-surface px-2 py-1 text-[12px]"
        >
          <option value="">{def ? `Mặc định: ${def.model}` : 'Chưa chọn mặc định'}</option>
          {usable.map((c) => (
            <optgroup key={c.id} label={c.name}>
              {c.models
                .filter((m) => m.category !== 'image')
                .map((m) => (
                  <option key={m.id} value={`${c.id}|${m.id}`}>
                    {m.id}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>
      {conn ? <span className="text-muted">qua {conn.name}</span> : null}
      {value && (value.conn !== def?.conn || value.model !== def?.model) ? (
        <button type="button" onClick={() => void setDefault()} className="font-semibold text-accent hover:underline">
          Đặt làm mặc định
        </button>
      ) : null}
      {!ready ? <span className="font-semibold text-danger">Chưa chọn model hoặc chưa có khóa</span> : null}
      {conn?.kind === 'relay' ? (
        <span className="w-full text-[11px] text-amber-800">Đi qua máy chủ {conn.name}: không gửi dữ liệu cá nhân hay tài liệu nội bộ.</span>
      ) : null}
    </div>
  )
}
