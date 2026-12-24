import { useEffect, useMemo, useState } from 'react'
import { aggregate, byModel, formatUsd, monthKey, priceKey, type CostRow } from '../../../../shared/cost'
import { useAi } from '../../store/ai'
import { useLibrary } from '../../store/library'

const TASK_LABEL: Record<string, string> = {
  kich_ban: 'Viết kịch bản',
  tieu_thuyet: 'Viết tiểu thuyết',
  ve_ma: 'Vẽ bằng mã',
  chuan_hoa: 'Chuẩn hoá prompt',
  phan_tich: 'Phân tích ảnh, thiết kế',
  code: 'Trợ lý code',
  tao_anh: 'Tạo ảnh',
  thu_nhanh: 'Hỏi nhanh'
}

function n(v: number): string {
  return v.toLocaleString('vi-VN')
}

function costCell(r: CostRow): string {
  if (r.cost === 0 && r.missingPrice) return 'chưa có giá'
  return `${formatUsd(r.cost)}${r.missingPrice ? ' (thiếu giá một số model)' : ''}`
}

function Table({ rows, first }: { rows: CostRow[]; first: string }): React.JSX.Element {
  return (
    <table className="w-full text-left text-[12px]">
      <thead className="text-muted">
        <tr>
          <th className="py-1 pr-3 font-semibold">{first}</th>
          <th className="py-1 pr-3 font-semibold">Lượt</th>
          <th className="py-1 pr-3 font-semibold">Token vào</th>
          <th className="py-1 pr-3 font-semibold">Token ra</th>
          <th className="py-1 pr-3 font-semibold">Ảnh</th>
          <th className="py-1 font-semibold">Chi phí</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.key} className="border-t border-line">
            <td className="py-1.5 pr-3">{r.key.split('-').reverse().join('/')}</td>
            <td className="py-1.5 pr-3">{n(r.calls)}</td>
            <td className="py-1.5 pr-3">
              {n(r.input)}
              {r.estimated ? '*' : ''}
            </td>
            <td className="py-1.5 pr-3">
              {n(r.output)}
              {r.estimated ? '*' : ''}
            </td>
            <td className="py-1.5 pr-3">{n(r.images)}</td>
            <td className="py-1.5">{costCell(r)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function PriceEditor({ conn, model }: { conn: string; model: string }): React.JSX.Element {
  const cost = useLibrary((s) => s.cost)
  const refreshCost = useLibrary((s) => s.refreshCost)
  const p = cost?.prices[priceKey(conn, model)]
  const [input, setInput] = useState(p ? String(p.input) : '')
  const [output, setOutput] = useState(p ? String(p.output) : '')
  const [image, setImage] = useState(p ? String(p.image) : '')
  const [err, setErr] = useState('')
  useEffect(() => {
    setInput(p ? String(p.input) : '')
    setOutput(p ? String(p.output) : '')
    setImage(p ? String(p.image) : '')
  }, [p?.input, p?.output, p?.image])
  const save = async (): Promise<void> => {
    const num = (s: string): number => Number(s.replace(',', '.') || '0')
    if (!input && !output && !image) {
      await window.api!.cost.setPrice(conn, model, null)
    } else {
      const r = await window.api!.cost.setPrice(conn, model, { input: num(input), output: num(output), image: num(image) })
      setErr(r.ok ? '' : r.error)
    }
    await refreshCost()
  }
  const box = 'w-20 rounded-md border border-line px-1.5 py-0.5 text-[12px]'
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <input aria-label="Giá 1 triệu token vào" value={input} onChange={(e) => setInput(e.target.value)} onBlur={() => void save()} placeholder="vào" className={box} />
      <input aria-label="Giá 1 triệu token ra" value={output} onChange={(e) => setOutput(e.target.value)} onBlur={() => void save()} placeholder="ra" className={box} />
      <input aria-label="Giá mỗi ảnh" value={image} onChange={(e) => setImage(e.target.value)} onBlur={() => void save()} placeholder="mỗi ảnh" className={box} />
      {p?.source === 'auto' ? <span className="text-[11px] text-amber-800">tự đọc, anh kiểm lại</span> : null}
      {err ? <span className="text-[11px] text-danger">{err}</span> : null}
    </span>
  )
}

/** Bảng chi phí theo ngày và tháng, tính từ sổ ghi mỗi lần gọi API và bảng giá anh nhập. */
export function CostView(): React.JSX.Element {
  const cost = useLibrary((s) => s.cost)
  const refreshCost = useLibrary((s) => s.refreshCost)
  const status = useAi((s) => s.status)
  const refreshAi = useAi((s) => s.refresh)

  useEffect(() => {
    void refreshCost()
    void refreshAi()
  }, [refreshCost, refreshAi])

  const thisMonth = monthKey(Date.now())
  const monthEntries = useMemo(() => (cost?.entries ?? []).filter((e) => monthKey(e.at) === thisMonth), [cost, thisMonth])
  const days = useMemo(() => (cost ? aggregate(monthEntries, cost.prices, 'day') : []), [cost, monthEntries])
  const months = useMemo(() => (cost ? aggregate(cost.entries, cost.prices, 'month') : []), [cost])
  const models = useMemo(() => (cost ? byModel(monthEntries, cost.prices) : []), [cost, monthEntries])
  const total = months.find((m) => m.key === thisMonth)
  const connName = (id: string): string => status?.connections.find((c) => c.id === id)?.name ?? id

  if (!cost) return <p className="text-[13px] text-muted">Đang tải...</p>

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pb-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ['Chi phí tháng này', total ? costCell(total) : '$0'],
          ['Lượt gọi API', n(total?.calls ?? 0)],
          ['Token vào / ra', `${n(total?.input ?? 0)} / ${n(total?.output ?? 0)}`],
          ['Ảnh đã tạo', n(total?.images ?? 0)]
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-line bg-surface p-3">
            <p className="text-[12px] text-muted">{label}</p>
            <p className="mt-1 text-[16px] font-bold">{value}</p>
          </div>
        ))}
      </div>
      <p className="text-[12px] leading-relaxed text-muted">
        Chi phí tính theo bảng giá bên dưới, đơn vị USD, là con số ước tính để anh theo dõi; số tiền thật xem ở trang thanh toán của từng bên. Dấu * là có lượt bên kia không báo số token, app ước theo độ dài chữ.
      </p>

      <section className="rounded-xl border border-line bg-surface p-4">
        <h2 className="mb-2 text-[13px] font-semibold">Theo model, tháng này, kèm bảng giá (USD mỗi 1 triệu token vào, ra, và mỗi ảnh)</h2>
        {models.length === 0 ? (
          <p className="text-[12px] text-muted">Tháng này chưa gọi API lần nào.</p>
        ) : (
          <table className="w-full text-left text-[12px]">
            <thead className="text-muted">
              <tr>
                <th className="py-1 pr-3 font-semibold">Model</th>
                <th className="py-1 pr-3 font-semibold">Lượt</th>
                <th className="py-1 pr-3 font-semibold">Chi phí</th>
                <th className="py-1 font-semibold">Giá</th>
              </tr>
            </thead>
            <tbody>
              {models.map((r) => (
                <tr key={r.key} className="border-t border-line align-top">
                  <td className="py-1.5 pr-3">
                    <span className="font-semibold">{r.model}</span>
                    <span className="block text-[11px] text-muted">{connName(r.conn)}</span>
                  </td>
                  <td className="py-1.5 pr-3">{n(r.calls)}</td>
                  <td className="py-1.5 pr-3">{costCell(r)}</td>
                  <td className="py-1.5">
                    <PriceEditor conn={r.conn} model={r.model} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="rounded-xl border border-line bg-surface p-4">
        <h2 className="mb-2 text-[13px] font-semibold">Theo ngày, tháng này</h2>
        {days.length ? <Table rows={days} first="Ngày" /> : <p className="text-[12px] text-muted">Chưa có.</p>}
      </section>

      <section className="rounded-xl border border-line bg-surface p-4">
        <h2 className="mb-2 text-[13px] font-semibold">Theo tháng</h2>
        {months.length ? <Table rows={months} first="Tháng" /> : <p className="text-[12px] text-muted">Chưa có.</p>}
      </section>

      {monthEntries.length ? (
        <section className="rounded-xl border border-line bg-surface p-4">
          <h2 className="mb-2 text-[13px] font-semibold">20 lượt gần nhất</h2>
          <ul className="text-[12px]">
            {[...monthEntries]
              .reverse()
              .slice(0, 20)
              .map((e, i) => (
                <li key={i} className="flex gap-3 border-t border-line py-1">
                  <span className="w-28 text-muted">{new Date(e.at).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}</span>
                  <span className="w-32">{TASK_LABEL[e.task] ?? e.task}</span>
                  <span className="flex-1 truncate">{e.model}</span>
                  <span>{e.images ? `${e.images} ảnh` : `${n(e.input)} / ${n(e.output)} token${e.estimated ? '*' : ''}`}</span>
                </li>
              ))}
          </ul>
        </section>
      ) : null}
      <button
        type="button"
        onClick={() => {
          if (window.confirm('Xóa toàn bộ sổ chi phí? Bảng giá vẫn giữ.')) void window.api!.cost.clear().then(refreshCost)
        }}
        className="self-start text-[12px] font-semibold text-muted hover:text-danger"
      >
        Xóa sổ chi phí
      </button>
    </div>
  )
}
