import { useEffect, useState } from 'react'
import type { Job } from '../store/jobs'
import { WAIT_CHOICES, usePrefs, type WaitChoice } from '../store/prefs'

/** Chọn thời gian chờ trước khi tự đổi model (bản 1.2.5). */
export function WaitSelect(): React.JSX.Element {
  const waitSec = usePrefs((s) => s.waitSec)
  const setWaitSec = usePrefs((s) => s.setWaitSec)
  return (
    <label className="flex items-center gap-2 text-[12px]">
      <span className="text-muted">Treo quá</span>
      <select
        value={waitSec}
        onChange={(e) => setWaitSec(Number(e.target.value) as WaitChoice)}
        className="rounded-md border border-line bg-surface px-1.5 py-1 text-[12px]"
        aria-label="Thời gian chờ trước khi tự đổi model"
      >
        {WAIT_CHOICES.map((w) => (
          <option key={w} value={w}>
            {w ? `${w} giây thì đổi model` : 'Không tự đổi model'}
          </option>
        ))}
      </select>
    </label>
  )
}

/** Thẻ tiến độ khi AI đang làm: model đang chạy, đã chờ bao lâu, khi nào tự đổi, các lần đã đổi. */
export function AiProgress({ job, title }: { job: Job; title: string }): React.JSX.Element {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  const total = Math.max(0, Math.round((now - job.startedAt) / 1000))
  const idle = Math.max(0, Math.round((now - (job.lastAt ?? job.startedAt)) / 1000))
  const wait = job.waitSec ?? 0
  const next = job.next ?? []
  const writing = job.text.length > 0
  const left = Math.max(0, wait - idle)
  return (
    <section aria-live="polite" className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span aria-hidden="true" className="inline-block h-2.5 w-2.5 animate-pulse rounded-full bg-accent" />
        <h3 className="text-[13px] font-semibold">{title}</h3>
        <span className="ml-auto text-[12px] tabular-nums text-muted">{total} giây</span>
      </div>
      <dl className="grid grid-cols-[110px_1fr] gap-x-3 gap-y-1 text-[12px]">
        {job.model ? (
          <>
            <dt className="text-muted">Model đang chạy</dt>
            <dd className="font-semibold">{job.model}</dd>
          </>
        ) : null}
        <dt className="text-muted">Tiến độ</dt>
        <dd>{writing ? `Đã nhận ${job.text.length} ký tự` : `Đang chờ chữ đầu tiên (${idle} giây)`}</dd>
        {next.length && wait ? (
          <>
            <dt className="text-muted">Dự phòng</dt>
            <dd>
              {idle >= Math.min(10, wait)
                ? `Còn ${left} giây không có chữ mới thì app chuyển sang ${next[0]}.`
                : `Nếu ${wait} giây không có chữ mới, app chuyển sang ${next[0]}.`}
              {next.length > 1 ? ` Sau đó: ${next.slice(1).join(', ')}.` : ''}
            </dd>
          </>
        ) : null}
      </dl>
      {job.switches?.length ? (
        <ul className="flex flex-col gap-1 rounded-lg bg-amber-50 p-2.5 text-[12px] text-amber-900">
          {job.switches.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}
