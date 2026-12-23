import { useState } from 'react'
import type { WorkspaceId } from '../../../../shared/prompts'
import { parseAnalysis } from '../../../../shared/analysis'
import { filesFromPaste } from '../../../../shared/codeAgent'
import { useDesign } from '../../store/design'
import { useWorkspace } from '../../store/workspace'
import { codeApi, copyText, readClipboard } from '../../platform'
import { useCodeUi } from '../../store/code'
import { useInbox, type AddResult, type InboxItem } from '../../store/inbox'
import { useNovel } from '../../store/novel'
import { newPartId, novelTitle, splitChapterTitle } from '../../../../shared/novel'

const FROM_LABEL: Record<WorkspaceId, string> = { 'kich-ban': 'Kịch bản', 'tieu-thuyet': 'Tiểu thuyết', 'tao-anh': 'Tạo ảnh', 'thiet-ke': 'Thiết kế', code: 'Code' }

function timeLabel(ms: number): string {
  const d = new Date(ms)
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `${pad(d.getHours())}:${pad(d.getMinutes())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`
}

function resultMessage(result: AddResult | 'denied' | null): string {
  if (!result) return ''
  if (result === 'denied') return 'Trình duyệt chưa cho đọc khay nhớ. Anh bấm Cho phép khi trình duyệt hỏi, rồi bấm lại.'
  if (result.ok) return `Đã đưa vào Hộp nhận: ${result.item.label.toLowerCase()}.`
  if (result.reason === 'empty') return 'Khay nhớ đang trống. Anh bấm Sao chép ở câu trả lời trong khung chat trước.'
  if (result.reason === 'duplicate') return 'Nội dung này vừa dán rồi.'
  return 'Nội dung quá dài, anh chép từng phần.'
}

/** Ghi code chép từ trang chat vào dự án code đang mở (chưa mở dự án nào thì tạo dự án mới). */
async function putIntoCodeProject(item: InboxItem): Promise<string> {
  const api = codeApi()
  const files = filesFromPaste(item.text)
  if (!api || files.length === 0) return 'Không nhận ra file code nào trong nội dung này.'
  let id = useCodeUi.getState().activeId
  let name = ''
  const list = await api.list()
  const found = list.find((p) => p.id === id)
  if (found) name = found.name
  else {
    const c = await api.create(item.summary.slice(0, 40) || 'Code dán từ chat')
    if (!c.ok) return c.error
    id = c.project.id
    name = c.project.name
    useCodeUi.getState().setActive(id)
  }
  const r = await api.apply(id!, files, 'Dán từ chat')
  if (!r.ok) return r.error
  return `Đã ghi ${files.map((f) => f.path).join(', ')} vào dự án "${name}". Bật Dùng API để xem trước và hoàn tác.`
}

/** Tab Viết tiểu thuyết: đưa chương chép từ trang chat vào truyện đang mở (bỏ phần tóm tắt sau dòng ---). */
async function putIntoNovel(item: InboxItem): Promise<string> {
  const st = useNovel.getState()
  if (!st.current) await st.refreshList()
  const n = useNovel.getState().current
  if (!n) return 'Chưa có truyện nào. Bật Dùng API, tạo truyện trước.'
  const text = item.text.split(/\n-{3,}\s*\n/)[0]!.trim()
  const view = useNovel.getState().view
  let planId = view.startsWith('chuong:') ? view.slice(7) : ''
  const plan = n.plans.find((p) => p.id === planId)
  if (!plan) {
    planId = newPartId('ch')
    useNovel.getState().mutate((x) => ({ ...x, plans: [...x.plans, { id: planId, title: splitChapterTitle(text).title, beats: '' }] }))
  }
  useNovel.getState().mutate((x) => ({ ...x, chapters: { ...x.chapters, [planId]: { text, summary: '', oneLine: '', remembered: false, updatedAt: Date.now() } } }))
  useNovel.getState().setView(`chuong:${planId}`)
  const no = useNovel.getState().current!.plans.findIndex((p) => p.id === planId) + 1
  return `Đã đưa vào Chương ${no} của "${novelTitle(n)}". Bật Dùng API để ghi nhớ mạch truyện, hoặc dùng lệnh ghi nhớ trong chương.`
}

function ItemCard({ item }: { item: InboxItem }): React.JSX.Element {
  const remove = useInbox((s) => s.remove)
  const [open, setOpen] = useState(false)
  const [codeNote, setCodeNote] = useState('')
  const canCode = codeApi() !== null && item.from === 'code' && filesFromPaste(item.text).length > 0
  const analysis = item.from === 'tao-anh' || item.from === 'thiet-ke' ? parseAnalysis(item.text) : null
  const openAnalysis = (): void => {
    if (!analysis) return
    const mode = item.from === 'thiet-ke' ? 'thiet-ke' : 'anh'
    const d = useDesign.getState()
    d.addAnalysis({ ...analysis, model: '', mode, focus: '', thumb: '' })
    if (mode === 'anh') d.setImageTab('analyze')
    else d.setDesignTab('mau')
    useWorkspace.getState().setMode(item.from, 'api')
  }
  return (
    <li className="rounded-lg border border-line bg-surface p-3">
      <p className="text-[12px] font-semibold text-accent">
        {item.label}
        <span className="font-normal text-muted"> · {FROM_LABEL[item.from]}</span>
      </p>
      {open ? (
        <pre className="mt-1 max-h-64 overflow-auto whitespace-pre-wrap break-words text-[12px] text-ink">{item.text}</pre>
      ) : (
        <p className="mt-1 break-words text-[13px] text-ink">{item.summary}</p>
      )}
      <div className="mt-2 flex items-center gap-3 text-[12px]">
        <span className="text-muted">{timeLabel(item.createdAt)}</span>
        <button type="button" className="ml-auto font-semibold text-accent hover:underline" onClick={() => setOpen((v) => !v)}>
          {open ? 'Thu gọn' : 'Xem hết'}
        </button>
        <button type="button" className="font-semibold text-accent hover:underline" onClick={() => void copyText(item.text)}>
          Chép lại
        </button>
        <button type="button" className="font-semibold text-muted hover:text-ink hover:underline" onClick={() => remove(item.id)}>
          Xóa
        </button>
      </div>
      {canCode ? (
        <button type="button" onClick={() => void putIntoCodeProject(item).then(setCodeNote)} className="mt-2 rounded-lg border border-line px-2.5 py-1 text-[12px] font-semibold hover:border-accent">
          Đưa vào dự án code
        </button>
      ) : null}
      {codeNote ? <p className="mt-1 text-[12px] text-muted">{codeNote}</p> : null}
      {item.from === 'tieu-thuyet' && item.text.length > 300 ? (
        <button type="button" onClick={() => void putIntoNovel(item).then(setCodeNote)} className="mt-2 rounded-lg border border-line px-2.5 py-1 text-[12px] font-semibold hover:border-accent">
          Đưa vào chương đang mở
        </button>
      ) : null}
      {analysis ? (
        <button type="button" onClick={openAnalysis} className="mt-2 rounded-lg border border-line px-2.5 py-1 text-[12px] font-semibold hover:border-accent">
          Xem dạng phân tích
        </button>
      ) : null}
    </li>
  )
}

export function InboxPanel({ workspace }: { workspace: WorkspaceId }): React.JSX.Element {
  const items = useInbox((s) => s.items)
  const addText = useInbox((s) => s.addText)
  const [result, setResult] = useState<AddResult | 'denied' | null>(null)

  // App chỉ đọc khay nhớ đúng lúc anh bấm nút này.
  const paste = async (): Promise<void> => {
    const text = await readClipboard()
    setResult(text === null ? 'denied' : addText(text, workspace))
  }

  return (
    <aside aria-label="Hộp nhận" className="flex w-72 shrink-0 flex-col overflow-y-auto pl-1">
      <h2 className="text-[13px] font-semibold text-ink">Đưa kết quả vào app</h2>
      <ol className="mt-2 list-decimal space-y-1 pl-5 text-[12px] leading-relaxed text-muted">
        <li>Bấm Sao chép ở câu trả lời trong khung chat.</li>
        <li>Bấm Dán vào Hộp nhận.</li>
      </ol>
      <button
        type="button"
        onClick={() => void paste()}
        className="mt-3 w-full rounded-lg bg-accent px-3 py-2 text-[13px] font-semibold text-on-accent hover:opacity-90"
      >
        Dán vào Hộp nhận
      </button>
      <p role="status" className="mt-2 min-h-[2.5em] text-[12px] leading-relaxed text-muted">
        {resultMessage(result)}
      </p>
      <h3 className="mt-2 text-[13px] font-semibold text-ink">Hộp nhận ({items.length})</h3>
      {items.length === 0 ? (
        <p className="mt-2 text-[12px] text-muted">Chưa có gì.</p>
      ) : (
        <ul className="mt-2 space-y-2">
          {items.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </ul>
      )}
      <p className="mt-4 text-[12px] leading-relaxed text-muted">
        Hộp nhận lưu trên máy này, dùng chung cho các tab, nội dung ở đây tự vào Thư viện. App chỉ đọc khay nhớ khi
        anh bấm nút, không tự gõ, tự gửi hay đọc tin trong khung chat.
      </p>
    </aside>
  )
}
