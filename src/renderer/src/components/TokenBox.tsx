import { useMemo, useState } from 'react'
import { compactTokens, monthKey, usageByPlatform } from '../../../shared/cost'
import { useLibrary } from '../store/library'

type Period = 'thang' | 'tat-ca'

/**
 * Khung nhỏ ở thanh bên trái: số token đã dùng qua API theo từng nền tảng (GPT, Claude, Gemini...),
 * có thanh màu để thấy nền tảng nào dùng nhiều nhất. Chỉ tính các lần gọi bằng khóa API trong app;
 * chat ở chế độ Đăng nhập không tính được.
 */
export function TokenBox(): React.JSX.Element | null {
  const cost = useLibrary((s) => s.cost)
  const [period, setPeriod] = useState<Period>(() => (localStorage.getItem('token-box-period') === 'tat-ca' ? 'tat-ca' : 'thang'))
  const rows = useMemo(() => {
    if (!cost) return []
    const key = monthKey(Date.now())
    return usageByPlatform(period === 'thang' ? cost.entries.filter((e) => monthKey(e.at) === key) : cost.entries)
  }, [cost, period])
  if (!cost) return null
  const max = Math.max(1, ...rows.map((r) => r.tokens))
  const total = rows.reduce((n, r) => n + r.tokens, 0)
  const pick = (p: Period): void => {
    setPeriod(p)
    localStorage.setItem('token-box-period', p)
  }

  return (
    <section
      aria-label="Token đã dùng theo nền tảng"
      title="Ước tính tương đối từ các lần gọi bằng khóa API trong app. Chat ở chế độ Đăng nhập không tính."
      className="mb-3 rounded-lg bg-side-hover/60 p-2.5"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="whitespace-nowrap font-semibold text-side-ink">Token đã dùng</span>
        <span className="flex shrink-0 overflow-hidden rounded-md border border-side-line text-[10px]">
          {(
            [
              ['thang', 'Tháng'],
              ['tat-ca', 'Tất cả']
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => pick(id)}
              aria-pressed={period === id}
              className={'whitespace-nowrap px-1.5 py-0.5 ' + (period === id ? 'bg-accent text-white' : 'hover:bg-side-hover')}
            >
              {label}
            </button>
          ))}
        </span>
      </div>
      {rows.length === 0 ? (
        <p className="leading-snug">Chưa gọi API nào {period === 'thang' ? 'trong tháng này' : ''}.</p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {rows.slice(0, 6).map((r) => (
            <li key={r.id} title={`${r.label}: ${r.tokens.toLocaleString('vi-VN')} token, ${r.calls} lần gọi${r.images ? `, ${r.images} ảnh` : ''}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5">
                  <span aria-hidden className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: r.color }} />
                  <span className="text-side-ink">{r.label}</span>
                </span>
                <span className="tabular-nums text-side-ink">{compactTokens(r.tokens)}</span>
              </div>
              <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-side-line">
                <div className="h-full rounded-full" style={{ width: `${Math.max(3, Math.round((r.tokens / max) * 100))}%`, backgroundColor: r.color }} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {rows.length > 0 ? (
        <div className="mt-2 flex justify-between border-t border-side-line pt-1.5">
          <span>Tổng</span>
          <span className="tabular-nums">{compactTokens(total)}</span>
        </div>
      ) : null}
    </section>
  )
}
