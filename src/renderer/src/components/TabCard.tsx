import { useId } from 'react'
import { useSessionState } from '../store/jobs'
import { CopyButton } from './CopyButton'

export interface TabItem {
  id: string
  label: string
  /** Số nhỏ cạnh tên thẻ, ví dụ số màu. */
  count?: number
  content: React.ReactNode
  /** Chữ chép khi bấm Chép ở thẻ này; bỏ trống thì không có nút Chép. */
  copy?: string
}

/**
 * Khối có thẻ (bản 1.2.5): gom các phần dài của kết quả AI vào một khung, mỗi phần một thẻ, để nhìn gọn.
 * Thẻ đang mở được nhớ theo `memory` trong lúc app mở.
 */
export function TabCard({
  title,
  tabs,
  memory,
  actions
}: {
  title: string
  tabs: TabItem[]
  memory: string
  actions?: React.ReactNode
}): React.JSX.Element | null {
  const shown = tabs.filter((t) => t.content !== null && t.content !== undefined && t.content !== false)
  const [picked, setPicked] = useSessionState<string>(`the:${memory}`, '')
  const base = useId()
  if (!shown.length) return null
  const active = shown.find((t) => t.id === picked) ?? shown[0]!
  const move = (dir: 1 | -1): void => {
    const i = shown.indexOf(active)
    const next = shown[(i + dir + shown.length) % shown.length]!
    setPicked(next.id)
    document.getElementById(`${base}-${next.id}`)?.focus()
  }
  return (
    <section className="overflow-hidden rounded-xl border border-line bg-surface">
      <div className="flex flex-wrap items-center gap-2 border-b border-line bg-surface-2/60 px-3 py-2">
        <h3 className="mr-1 text-[13px] font-semibold">{title}</h3>
        <div role="tablist" aria-label={title} className="flex flex-wrap gap-1 rounded-lg bg-surface-2 p-0.5">
          {shown.map((t) => {
            const on = t.id === active.id
            return (
              <button
                key={t.id}
                id={`${base}-${t.id}`}
                type="button"
                role="tab"
                aria-selected={on}
                aria-controls={`${base}-panel`}
                tabIndex={on ? 0 : -1}
                onClick={() => setPicked(t.id)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowRight') move(1)
                  if (e.key === 'ArrowLeft') move(-1)
                }}
                className={`rounded-md px-2.5 py-1 text-[12px] font-semibold ${on ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'}`}
              >
                {t.label}
                {t.count ? <span className="ml-1 font-normal text-muted">{t.count}</span> : null}
              </button>
            )
          })}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {active.copy ? <CopyButton text={active.copy} /> : null}
          {actions}
        </div>
      </div>
      <div id={`${base}-panel`} role="tabpanel" aria-labelledby={`${base}-${active.id}`} className="p-3">
        {active.content}
      </div>
    </section>
  )
}
