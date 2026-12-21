import { useEffect, useMemo, useRef, useState } from 'react'
import { bundleForPreview, compactDiff, diffLines, htmlEntries, type CodeFile } from '../../../../shared/codeAgent'

export interface LastChange {
  note: string
  before: Record<string, string | null>
  after: Record<string, string | null>
}

type Tab = 'xem' | 'file' | 'doi'

// Chèn vào trang xem trước: báo lỗi của trang về app để anh nhờ AI sửa.
const ERROR_REPORTER = `<script>(function(){function s(m){try{parent.postMessage({type:'pcgx-preview-error',message:String(m).slice(0,500)},'*')}catch(e){}}window.addEventListener('error',function(e){s((e.message||'Lỗi')+(e.lineno?' (dòng '+e.lineno+')':''))});window.addEventListener('unhandledrejection',function(e){s(e.reason&&e.reason.message?e.reason.message:e.reason)})})()</script>`

function withReporter(html: string): string {
  const m = /<head[^>]*>/i.exec(html)
  if (m) return html.slice(0, m.index + m[0].length) + ERROR_REPORTER + html.slice(m.index + m[0].length)
  return ERROR_REPORTER + html
}

function Preview({ files, onError }: { files: CodeFile[]; onError: (msg: string) => void }): React.JSX.Element {
  const entries = useMemo(() => htmlEntries(files), [files])
  const [entry, setEntry] = useState('')
  const [reload, setReload] = useState(0)
  const frame = useRef<HTMLIFrameElement>(null)
  const page = entries.includes(entry) ? entry : (entries[0] ?? '')
  const html = useMemo(() => (page ? bundleForPreview(files, page) : null), [files, page])

  useEffect(() => {
    const onMessage = (e: MessageEvent): void => {
      const win = frame.current?.contentWindow
      if (!win || e.source !== win || !e.data || typeof e.data !== 'object') return
      if (e.data.type === 'pcgx-preview-ready' && html !== null) win.postMessage({ type: 'pcgx-preview', html: withReporter(html) }, '*')
      else if (e.data.type === 'pcgx-preview-error' && typeof e.data.message === 'string') onError(e.data.message)
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [html, onError])

  if (!page || html === null) {
    return <p className="p-6 text-center text-[13px] text-muted">Dự án chưa có trang HTML để xem trước. Các file khác xem ở thẻ File.</p>
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex items-center gap-2 text-[12px]">
        {entries.length > 1 ? (
          <select aria-label="Trang xem trước" value={page} onChange={(e) => setEntry(e.target.value)} className="rounded-lg border border-line bg-surface px-2 py-1">
            {entries.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        ) : (
          <span className="font-semibold">{page}</span>
        )}
        <button type="button" onClick={() => setReload((n) => n + 1)} className="ml-auto rounded-lg border border-line px-2.5 py-1 font-semibold hover:border-accent">
          Tải lại
        </button>
      </div>
      <iframe
        key={`${page}-${reload}-${html.length}-${files.length}`}
        ref={frame}
        title="Xem trước trang"
        src="./preview.html"
        sandbox="allow-scripts allow-forms allow-modals"
        className="min-h-0 w-full flex-1 rounded-lg border border-line bg-white"
      />
      <p className="text-[11px] text-muted">Trang chạy trong khung cách ly, không đọc được dữ liệu của app. Liên kết sang trang khác trong dự án thì chọn trang ở ô phía trên.</p>
    </div>
  )
}

function Files({ files }: { files: CodeFile[] }): React.JSX.Element {
  const [open, setOpen] = useState('')
  const current = files.find((f) => f.path === open) ?? files[0]
  if (!current) return <p className="p-6 text-center text-[13px] text-muted">Chưa có file nào.</p>
  return (
    <div className="flex min-h-0 flex-1 gap-2">
      <ul className="w-44 shrink-0 overflow-y-auto text-[12px]">
        {files.map((f) => (
          <li key={f.path}>
            <button
              type="button"
              onClick={() => setOpen(f.path)}
              className={`w-full truncate rounded-md px-2 py-1 text-left ${f.path === current.path ? 'bg-accent-soft font-semibold text-accent-ink' : 'hover:bg-canvas'}`}
            >
              {f.path}
            </button>
          </li>
        ))}
      </ul>
      <pre className="min-h-0 min-w-0 flex-1 overflow-auto rounded-lg border border-line bg-surface p-3 font-mono text-[12px] leading-snug">{current.content}</pre>
    </div>
  )
}

function Changes({ change }: { change: LastChange | null }): React.JSX.Element {
  if (!change) return <p className="p-6 text-center text-[13px] text-muted">Lần sửa gần nhất sẽ hiện ở đây, dòng thêm màu xanh, dòng bỏ màu đỏ.</p>
  const paths = Object.keys(change.after)
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
      <p className="text-[12px] text-muted">Lần sửa: {change.note}</p>
      {paths.map((p) => {
        const before = change.before[p] ?? null
        const after = change.after[p] ?? null
        const status = before === null ? 'Tạo mới' : after === null ? 'Đã xóa' : 'Đã sửa'
        const lines = before !== null && after !== null ? diffLines(before, after) : null
        return (
          <section key={p} className="rounded-lg border border-line bg-surface">
            <h3 className="border-b border-line px-3 py-1.5 text-[12px] font-semibold">
              {p} <span className="font-normal text-muted">({status})</span>
            </h3>
            {before !== null && after !== null ? (
              lines ? (
                <pre className="overflow-x-auto p-2 font-mono text-[11px] leading-snug">
                  {compactDiff(lines).map((l, i) =>
                    l.type === 'skip' ? (
                      <div key={i} className="text-muted">
                        ... {l.count} dòng không đổi
                      </div>
                    ) : (
                      <div key={i} className={l.type === 'add' ? 'bg-green-50 text-green-800' : l.type === 'del' ? 'bg-red-50 text-red-800' : ''}>
                        {l.type === 'add' ? '+ ' : l.type === 'del' ? '- ' : '  '}
                        {l.text}
                      </div>
                    )
                  )}
                </pre>
              ) : (
                <p className="p-3 text-[12px] text-muted">File quá dài để so từng dòng.</p>
              )
            ) : (
              <p className="p-3 text-[12px] text-muted">{after === null ? 'File đã bị xóa.' : `${after.split('\n').length} dòng.`}</p>
            )}
          </section>
        )
      })}
    </div>
  )
}

export function ProjectPanel({ files, change, onError }: { files: CodeFile[]; change: LastChange | null; onError: (msg: string) => void }): React.JSX.Element {
  const [tab, setTab] = useState<Tab>('xem')
  const tabs: [Tab, string][] = [
    ['xem', 'Xem trước'],
    ['file', `File (${files.length})`],
    ['doi', 'Thay đổi']
  ]
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div role="tablist" className="flex gap-1">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            role="tab"
            type="button"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`rounded-lg px-3 py-1 text-[12px] font-semibold ${tab === id ? 'bg-accent-soft text-accent-ink' : 'text-muted hover:text-ink'}`}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 'xem' ? <Preview files={files} onError={onError} /> : tab === 'file' ? <Files files={files} /> : <Changes change={change} />}
    </div>
  )
}
