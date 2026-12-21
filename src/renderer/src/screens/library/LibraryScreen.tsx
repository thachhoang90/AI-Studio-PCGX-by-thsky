import { useEffect, useMemo, useState } from 'react'
import { LIBRARY_KINDS, filterItems, type LibraryItem } from '../../../../shared/library'
import { scriptToDocx } from '../../lib/docx'
import { saveFile } from '../../lib/files'
import { copyText, hasApi, isDesktop } from '../../platform'
import { useLibrary } from '../../store/library'
import { CodeProjectsView } from './CodeProjectsView'
import { CostView } from './CostView'
import { ImageThumb, ImageViewer } from './ImageThumb'

const KIND_LABEL = Object.fromEntries(LIBRARY_KINDS.map((k) => [k.id, k.label])) as Record<LibraryItem['kind'], string>

function timeLabel(ms: number): string {
  const d = new Date(ms)
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `${pad(d.getHours())}:${pad(d.getMinutes())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
}

function Detail({ item, onClose }: { item: LibraryItem; onClose: () => void }): React.JSX.Element {
  const data = useLibrary((s) => s.data)
  const refresh = useLibrary((s) => s.refresh)
  const [title, setTitle] = useState(item.title)
  const [msg, setMsg] = useState('')
  const [viewing, setViewing] = useState(false)
  const api = window.api!
  const btn = 'rounded-lg border border-line px-3 py-1.5 text-[12px] font-semibold hover:border-accent'

  useEffect(() => setTitle(item.title), [item.id, item.title])

  const exportAs = async (kind: 'docx' | 'md' | 'txt'): Promise<void> => {
    const bytes = kind === 'docx' ? await scriptToDocx(item.text) : new TextEncoder().encode(item.text)
    const r = await saveFile(item.title, kind, bytes)
    setMsg(r.message)
  }

  return (
    <aside aria-label="Chi tiết" className="flex w-96 shrink-0 flex-col gap-3 overflow-y-auto rounded-xl border border-line bg-surface p-4">
      <div className="flex items-center gap-2">
        <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-semibold text-muted">{KIND_LABEL[item.kind]}</span>
        <button type="button" onClick={onClose} className="ml-auto text-[12px] font-semibold text-muted hover:text-ink">
          Đóng
        </button>
      </div>
      <input
        aria-label="Tên"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onBlur={() => {
          if (title.trim() && title !== item.title) void api.library.rename(item.id, title).then(refresh)
        }}
        className="rounded-lg border border-line px-2.5 py-1.5 text-[14px] font-semibold"
      />
      <p className="text-[12px] text-muted">
        {timeLabel(item.updatedAt)}
        {item.model ? `, ${item.model}` : ''}
        {item.aspect ? `, khổ ${item.aspect}` : ''}
      </p>
      <label className="text-[12px] font-semibold text-muted">
        Dự án
        <select
          value={item.project}
          onChange={(e) => void api.library.setProject([item.id], e.target.value).then(refresh)}
          className="mt-1 w-full rounded-lg border border-line bg-surface px-2 py-1.5 text-[13px] font-normal text-ink"
        >
          <option value="">Chưa gom vào dự án</option>
          {data?.projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      {item.kind === 'image' ? (
        <>
          <button type="button" onClick={() => setViewing(true)} title="Xem lớn">
            <ImageThumb id={item.id} alt={item.title} className="w-full rounded-lg border border-line object-contain" />
          </button>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btn} onClick={() => void api.library.saveImageAs(item.id).then((r) => setMsg(r.ok ? 'Đã lưu ảnh.' : ''))}>
              Lưu về máy
            </button>
            <button
              type="button"
              className={btn}
              onClick={() => void api.library.copyImage(item.id).then((ok) => setMsg(ok ? 'Đã chép ảnh.' : 'Chưa chép được.'))}
            >
              Chép ảnh
            </button>
            {isDesktop() ? (
              <button type="button" className={btn} onClick={() => void api.library.reveal(item.id)}>
                Mở thư mục
              </button>
            ) : null}
            <button type="button" className={btn} onClick={() => void copyText(item.text).then(() => setMsg('Đã chép prompt.'))}>
              Chép prompt
            </button>
          </div>
          <p className="text-[12px] font-semibold text-muted">Prompt đã dùng</p>
          <p className="whitespace-pre-wrap text-[12px] leading-relaxed">{item.text}</p>
        </>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btn} onClick={() => void copyText(item.text).then(() => setMsg('Đã chép.'))}>
              Chép
            </button>
            {item.kind === 'script' ? (
              <button type="button" className={btn} onClick={() => void exportAs('docx')}>
                Xuất .docx
              </button>
            ) : null}
            <button type="button" className={btn} onClick={() => void exportAs(item.kind === 'script' ? 'md' : 'txt')}>
              Xuất {item.kind === 'script' ? '.md' : '.txt'}
            </button>
          </div>
          <pre className="whitespace-pre-wrap break-words font-sans text-[13px] leading-relaxed">{item.text}</pre>
        </>
      )}
      <button
        type="button"
        onClick={() => {
          if (window.confirm(`Xóa "${item.title}" khỏi Thư viện?${item.kind === 'image' ? ' File ảnh cũng bị xóa.' : ''}`)) {
            void api.library.remove([item.id]).then(() => {
              onClose()
              void refresh()
            })
          }
        }}
        className="self-start text-[12px] font-semibold text-muted hover:text-danger"
      >
        Xóa khỏi Thư viện
      </button>
      {msg ? <p className="text-[12px] text-ok">{msg}</p> : null}
      {viewing ? <ImageViewer id={item.id} onClose={() => setViewing(false)} /> : null}
    </aside>
  )
}

function Card({ item, selected, onToggle, onOpen }: { item: LibraryItem; selected: boolean; onToggle: () => void; onOpen: () => void }): React.JSX.Element {
  return (
    <li className={`group relative overflow-hidden rounded-xl border bg-surface ${selected ? 'border-accent ring-2 ring-accent/30' : 'border-line'}`}>
      <input
        type="checkbox"
        aria-label={`Chọn ${item.title}`}
        checked={selected}
        onChange={onToggle}
        className={`absolute top-2 left-2 z-10 h-4 w-4 ${selected ? '' : 'opacity-0 group-hover:opacity-100'}`}
      />
      <button type="button" onClick={onOpen} className="block w-full text-left">
        {item.kind === 'image' ? (
          <ImageThumb id={item.id} alt={item.title} className="aspect-square w-full bg-surface-2 object-cover" />
        ) : (
          <div className="aspect-square overflow-hidden bg-surface-2 p-3 text-[11px] leading-relaxed text-muted">{item.text.slice(0, 400)}</div>
        )}
        <div className="p-2">
          <p className="truncate text-[12px] font-semibold">{item.title}</p>
          <p className="text-[11px] text-muted">
            {KIND_LABEL[item.kind]}, {timeLabel(item.updatedAt).slice(6, 11)}
          </p>
        </div>
      </button>
    </li>
  )
}

function Items(): React.JSX.Element {
  const data = useLibrary((s) => s.data)
  const filter = useLibrary((s) => s.filter)
  const setFilter = useLibrary((s) => s.setFilter)
  const refresh = useLibrary((s) => s.refresh)
  const [selected, setSelected] = useState<string[]>([])
  const [openId, setOpenId] = useState<string | null>(null)

  const items = useMemo(() => filterItems(data?.items ?? [], filter), [data, filter])
  const open = items.find((i) => i.id === openId) ?? data?.items.find((i) => i.id === openId) ?? null
  const chip = (on: boolean): string =>
    `rounded-full border px-3 py-1 text-[12px] font-medium ${on ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line bg-surface text-ink hover:border-accent'}`
  const counts = (kind: string): number => (data?.items ?? []).filter((i) => !kind || i.kind === kind).length

  const bulkProject = async (project: string): Promise<void> => {
    await window.api!.library.setProject(selected, project)
    setSelected([])
    await refresh()
  }

  return (
    <div className="flex min-h-0 flex-1 gap-4">
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setFilter({ kind: '' })} className={chip(filter.kind === '')}>
            Tất cả ({counts('')})
          </button>
          {LIBRARY_KINDS.map((k) => (
            <button key={k.id} type="button" onClick={() => setFilter({ kind: k.id })} className={chip(filter.kind === k.id)}>
              {k.label} ({counts(k.id)})
            </button>
          ))}
          <select
            aria-label="Lọc theo dự án"
            value={filter.project}
            onChange={(e) => setFilter({ project: e.target.value })}
            className="rounded-lg border border-line bg-surface px-2 py-1 text-[12px]"
          >
            <option value="*">Mọi dự án</option>
            <option value="">Chưa gom vào dự án</option>
            {data?.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <input
            aria-label="Tìm"
            value={filter.query}
            onChange={(e) => setFilter({ query: e.target.value })}
            placeholder="Tìm theo tên, nội dung, model"
            className="min-w-48 flex-1 rounded-lg border border-line bg-surface px-3 py-1 text-[12px]"
          />
        </div>
        {selected.length ? (
          <div className="flex flex-wrap items-center gap-2 rounded-lg bg-accent-soft px-3 py-2 text-[12px]">
            <span className="font-semibold">Đã chọn {selected.length}</span>
            <select
              aria-label="Chuyển vào dự án"
              value=""
              onChange={(e) => void bulkProject(e.target.value === '-' ? '' : e.target.value)}
              className="rounded-lg border border-line bg-surface px-2 py-1"
            >
              <option value="" disabled>
                Chuyển vào dự án...
              </option>
              <option value="-">Bỏ khỏi dự án</option>
              {data?.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`Xóa ${selected.length} mục khỏi Thư viện? Ảnh trong đó cũng bị xóa khỏi máy.`)) {
                  void window.api!.library.remove(selected).then(() => {
                    setSelected([])
                    void refresh()
                  })
                }
              }}
              className="font-semibold text-danger hover:underline"
            >
              Xóa
            </button>
            <button type="button" onClick={() => setSelected(items.map((i) => i.id))} className="font-semibold text-accent hover:underline">
              Chọn hết {items.length}
            </button>
            <button type="button" onClick={() => setSelected([])} className="ml-auto font-semibold text-muted hover:text-ink">
              Bỏ chọn
            </button>
          </div>
        ) : null}
        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line p-8 text-center">
            <p className="text-[14px] font-semibold">{data?.items.length ? 'Không có mục nào khớp bộ lọc' : 'Thư viện đang trống'}</p>
            <p className="max-w-md text-[12px] text-muted">
              Kịch bản, prompt đã chuẩn hoá, ảnh đã tạo và nội dung Hộp nhận tự vào đây. Chọn một dự án ở mục Dự án thì mọi thứ làm sau đó tự gom vào dự án đó.
            </p>
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-3 overflow-y-auto pb-4 md:grid-cols-3 xl:grid-cols-5">
            {items.slice(0, 300).map((it) => (
              <Card
                key={it.id}
                item={it}
                selected={selected.includes(it.id)}
                onToggle={() => setSelected((s) => (s.includes(it.id) ? s.filter((x) => x !== it.id) : [...s, it.id]))}
                onOpen={() => setOpenId(it.id)}
              />
            ))}
          </ul>
        )}
        {items.length > 300 ? <p className="text-[12px] text-muted">Đang hiện 300 mục mới nhất; gõ tìm hoặc lọc để thấy mục cũ hơn.</p> : null}
      </div>
      {open ? <Detail item={open} onClose={() => setOpenId(null)} /> : null}
    </div>
  )
}

export function LibraryScreen(): React.JSX.Element {
  const refresh = useLibrary((s) => s.refresh)
  const [tab, setTab] = useState<'items' | 'code' | 'cost'>('items')

  useEffect(() => {
    void refresh()
  }, [refresh])

  if (!hasApi()) {
    return (
      <section className="p-6">
        <h1 className="text-[17px] font-bold">Thư viện</h1>
        <p className="mt-3 rounded-xl border border-line bg-surface p-4 text-[13px]">Bản web có Thư viện ở giai đoạn 5. Hiện Thư viện nằm trong app Windows.</p>
      </section>
    )
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 px-4 py-3">
      <header className="flex items-center gap-3">
        <h1 className="text-[17px] font-bold">Thư viện</h1>
        <div role="tablist" aria-label="Phần của Thư viện" className="flex rounded-lg border border-line bg-surface p-0.5">
          {(
            [
              ['items', 'Đã làm'],
              ['code', 'Dự án code'],
              ['cost', 'Chi phí']
            ] as const
          ).map(([id, text]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`rounded-md px-4 py-1 text-[12px] font-semibold ${tab === id ? 'bg-accent-soft text-accent-ink' : 'text-muted hover:text-ink'}`}
            >
              {text}
            </button>
          ))}
        </div>
      </header>
      {tab === 'items' ? <Items /> : tab === 'code' ? <CodeProjectsView /> : <CostView />}
    </div>
  )
}
