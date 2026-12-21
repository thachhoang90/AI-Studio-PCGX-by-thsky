import { useState } from 'react'
import type { WorkspaceId } from '../../../../shared/prompts'
import { copyText, readClipboard } from '../../platform'
import { useInbox, type AddResult, type InboxItem } from '../../store/inbox'

const FROM_LABEL: Record<WorkspaceId, string> = { 'kich-ban': 'Kịch bản', 'tao-anh': 'Tạo ảnh', code: 'Code' }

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

function ItemCard({ item }: { item: InboxItem }): React.JSX.Element {
  const remove = useInbox((s) => s.remove)
  const [open, setOpen] = useState(false)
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
        Hộp nhận lưu trên máy này, dùng chung cho 3 tab. Từ giai đoạn 3, nội dung ở đây vào Thư viện. App chỉ đọc khay nhớ khi
        anh bấm nút, không tự gõ, tự gửi hay đọc tin trong khung chat.
      </p>
    </aside>
  )
}
