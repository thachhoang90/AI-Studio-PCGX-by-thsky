import { useEffect, useState } from 'react'
import { LIBRARY_KINDS } from '../../../../shared/library'
import { isDesktop } from '../../platform'
import { useLibrary } from '../../store/library'
import { useUi } from '../../store/ui'

/** Dự án: gom kịch bản, prompt và ảnh của cùng một video hay chiến dịch. */
export function ProjectsScreen(): React.JSX.Element {
  const data = useLibrary((s) => s.data)
  const refresh = useLibrary((s) => s.refresh)
  const setFilter = useLibrary((s) => s.setFilter)
  const setSection = useUi((s) => s.setSection)
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null)

  useEffect(() => {
    void refresh()
  }, [refresh])

  if (!isDesktop()) {
    return (
      <section className="p-6">
        <h1 className="text-[17px] font-bold">Dự án</h1>
        <p className="mt-3 rounded-xl border border-line bg-surface p-4 text-[13px]">Bản web có Dự án ở giai đoạn 5. Hiện Dự án nằm trong app Windows.</p>
      </section>
    )
  }

  const api = window.api!
  const create = async (): Promise<void> => {
    const r = await api.projects.create(name)
    if (!r.ok) return setError(r.error)
    setName('')
    setError('')
    await api.projects.setActive(r.project.id)
    await refresh()
  }
  const count = (project: string, kind: string): number => (data?.items ?? []).filter((i) => i.project === project && i.kind === kind).length
  const loose = (data?.items ?? []).filter((i) => !i.project).length

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-4 px-6 py-6">
      <header>
        <h1 className="text-[17px] font-bold">Dự án</h1>
        <p className="mt-1 text-[13px] leading-relaxed text-muted">
          Chọn một dự án đang làm thì mọi kịch bản, prompt và ảnh tạo sau đó tự gom vào dự án đó. Mục đã có thì chuyển ở Thư viện.
        </p>
      </header>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          void create()
        }}
      >
        <input
          aria-label="Tên dự án mới"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Tên dự án mới, ví dụ: Video giữ ấm mùa đông"
          className="flex-1 rounded-lg border border-line bg-surface px-3 py-2 text-[13px]"
        />
        <button type="submit" disabled={!name.trim()} className="rounded-lg bg-accent px-4 py-2 text-[13px] font-semibold text-on-accent hover:opacity-90 disabled:opacity-50">
          Tạo dự án
        </button>
      </form>
      {error ? <p className="text-[12px] text-danger">{error}</p> : null}
      <ul className="flex flex-col gap-2">
        {data?.projects.map((p) => {
          const active = data.activeProject === p.id
          return (
            <li key={p.id} className={`flex flex-wrap items-center gap-3 rounded-xl border p-3 ${active ? 'border-accent bg-accent-soft' : 'border-line bg-surface'}`}>
              {editing?.id === p.id ? (
                <input
                  aria-label="Tên dự án"
                  autoFocus
                  value={editing.name}
                  onChange={(e) => setEditing({ id: p.id, name: e.target.value })}
                  onBlur={() => void api.projects.rename(p.id, editing.name).then(() => (setEditing(null), refresh()))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
                  }}
                  className="rounded-lg border border-line px-2 py-1 text-[14px] font-semibold"
                />
              ) : (
                <span className="text-[14px] font-semibold">{p.name}</span>
              )}
              {active ? <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-on-accent">Đang làm</span> : null}
              <span className="text-[12px] text-muted">{LIBRARY_KINDS.map((k) => `${count(p.id, k.id)} ${k.label.toLowerCase()}`).join(', ')}</span>
              <div className="ml-auto flex gap-3 text-[12px] font-semibold">
                <button type="button" onClick={() => void api.projects.setActive(active ? '' : p.id).then(refresh)} className="text-accent hover:underline">
                  {active ? 'Thôi làm' : 'Đặt là đang làm'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFilter({ project: p.id, kind: '', query: '' })
                    setSection('thu-vien')
                  }}
                  className="text-accent hover:underline"
                >
                  Xem trong Thư viện
                </button>
                <button type="button" onClick={() => setEditing({ id: p.id, name: p.name })} className="text-muted hover:text-ink">
                  Đổi tên
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`Xóa dự án "${p.name}"? Các mục trong đó vẫn còn trong Thư viện.`)) void api.projects.remove(p.id).then(refresh)
                  }}
                  className="text-muted hover:text-danger"
                >
                  Xóa
                </button>
              </div>
            </li>
          )
        })}
      </ul>
      {data && data.projects.length === 0 ? <p className="text-[13px] text-muted">Chưa có dự án nào.</p> : null}
      {loose ? <p className="text-[12px] text-muted">Có {loose} mục trong Thư viện chưa gom vào dự án nào.</p> : null}
    </div>
  )
}
