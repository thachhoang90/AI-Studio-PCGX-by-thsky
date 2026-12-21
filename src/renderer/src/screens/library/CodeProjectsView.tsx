import { useEffect, useState } from 'react'
import type { CodeProject } from '../../../../shared/codeProject'
import { codeApi } from '../../platform'
import { useCodeUi } from '../../store/code'
import { useUi } from '../../store/ui'
import { useWorkspace } from '../../store/workspace'

function dateLabel(ms: number): string {
  const d = new Date(ms)
  return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`
}

/** Thư viện, thẻ Dự án code: các dự án của Trợ lý code. */
export function CodeProjectsView(): React.JSX.Element {
  const api = codeApi()
  const [projects, setProjects] = useState<CodeProject[] | null>(null)
  const [root, setRoot] = useState('')

  useEffect(() => {
    if (!api) return
    void api.list().then(setProjects)
    void api.rootDir().then(setRoot)
  }, [api])

  const open = (id: string): void => {
    useCodeUi.getState().setActive(id)
    useWorkspace.getState().setMode('code', 'api')
    useUi.getState().setSection('code')
  }

  if (!api) return <p className="text-[13px] text-muted">Chưa có nơi lưu dự án code.</p>
  if (!projects) return <p className="text-[13px] text-muted">Đang tải...</p>
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
      <p className="text-[12px] text-muted">{root ? `Các dự án nằm trong thư mục ${root}.` : 'Các dự án lưu trong trình duyệt này.'}</p>
      {projects.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line p-6 text-center text-[13px] text-muted">Chưa có dự án code nào. Mở Trợ lý code và nói thứ anh muốn làm.</p>
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-3">
          {projects.map((p) => (
            <li key={p.id} className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-3">
              <p className="truncate text-[13px] font-semibold">{p.name}</p>
              <p className="text-[11px] text-muted">
                {p.fileCount} file, sửa lần cuối {dateLabel(p.updatedAt)}
              </p>
              <div className="flex gap-2 text-[12px]">
                <button type="button" onClick={() => open(p.id)} className="rounded-lg bg-accent px-3 py-1 font-semibold text-on-accent hover:opacity-90">
                  Mở
                </button>
                {api.reveal ? (
                  <button type="button" onClick={() => void api.reveal?.(p.id)} className="rounded-lg border border-line px-3 py-1 font-semibold hover:border-accent">
                    Mở thư mục
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
