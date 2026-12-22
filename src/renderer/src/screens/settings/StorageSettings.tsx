import { useCallback, useEffect, useState } from 'react'
import { FOLDER_KINDS, formatBytes, type CleanGroupId, type FolderInfo, type FolderKind, type FolderPick, type StorageReport } from '../../../../shared/storage'
import { isDesktop } from '../../platform'
import { useLibrary } from '../../store/library'

const plain = 'rounded-lg border border-line px-3 py-1.5 text-[12px] font-semibold hover:border-accent disabled:opacity-50'
const primary = 'rounded-lg bg-accent px-3 py-1.5 text-[12px] font-semibold text-on-accent hover:opacity-90 disabled:opacity-50'

/** Thư mục lưu (chỉ app Windows): Thư viện, dự án code, nơi lưu file xuất. Đổi thì hỏi chuyển dữ liệu cũ. */
export function FolderSettings(): React.JSX.Element | null {
  const storage = window.api?.storage
  const refreshLibrary = useLibrary((s) => s.refresh)
  const [folders, setFolders] = useState<FolderInfo[] | null>(null)
  const [pick, setPick] = useState<Extract<FolderPick, { ok: true }> | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  const load = useCallback(async () => {
    if (storage?.folders) setFolders(await storage.folders())
  }, [storage])

  useEffect(() => {
    void load()
  }, [load])

  if (!isDesktop() || !storage?.folders || !storage.pick || !storage.apply) return null

  const choose = async (kind: FolderKind): Promise<void> => {
    setMsg('')
    const r = await storage.pick!(kind)
    if (!r.ok) {
      if (r.error) setMsg(r.error)
      return
    }
    if (r.same) {
      setMsg('Đó là thư mục đang dùng.')
      return
    }
    if (r.kind === 'exports') {
      await apply(r.kind, 'switch')
      return
    }
    setPick(r)
  }

  const apply = async (kind: FolderKind, mode: 'move' | 'switch'): Promise<void> => {
    setBusy(true)
    try {
      const r = await storage.apply!(kind, mode)
      setMsg(r.ok ? r.moved || 'Đã đổi thư mục lưu.' : r.error)
      setPick(null)
      await load()
      if (kind === 'library') await refreshLibrary()
    } finally {
      setBusy(false)
    }
  }

  return (
    <section id="thu-muc-luu" className="flex scroll-mt-4 flex-col gap-3 rounded-xl border border-line bg-surface p-4">
      <h2 className="text-[14px] font-semibold">Thư mục lưu</h2>
      <p className="text-[12px] text-muted">Khóa API và thiết lập luôn ở thư mục dữ liệu của app trên máy này, vì khóa mã hóa gắn với tài khoản Windows.</p>
      {(folders ?? []).map((f) => {
        const meta = FOLDER_KINDS.find((k) => k.id === f.kind)!
        return (
          <div key={f.kind} className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold">
                {meta.label}
                {f.kind !== 'exports' ? <span className="font-normal text-muted"> · {formatBytes(f.bytes)}</span> : null}
                {f.isDefault ? <span className="font-normal text-muted"> · mặc định</span> : null}
              </p>
              <p className="text-[12px] text-muted">{meta.note}</p>
              <p className="mt-0.5 break-all font-mono text-[12px]">{f.path}</p>
            </div>
            <button type="button" disabled={busy} onClick={() => void choose(f.kind)} className={plain}>
              Đổi thư mục
            </button>
            <button type="button" onClick={() => void storage.open?.(f.kind)} className={plain}>
              Mở
            </button>
          </div>
        )
      })}
      {pick ? (
        <div className="flex flex-col gap-2 rounded-lg border border-accent bg-accent-soft/40 p-3 text-[13px]">
          <p>
            Thư mục mới cho {FOLDER_KINDS.find((k) => k.id === pick.kind)?.label}: <span className="break-all font-mono text-[12px]">{pick.path}</span>
          </p>
          {pick.note ? <p className="text-[12px] text-muted">{pick.note}</p> : null}
          <div className="flex flex-wrap gap-2">
            {pick.hasData ? (
              <button type="button" disabled={busy} onClick={() => void apply(pick.kind, 'switch')} className={primary}>
                Dùng dữ liệu ở thư mục mới
              </button>
            ) : (
              <>
                <button type="button" disabled={busy} onClick={() => void apply(pick.kind, 'move')} className={primary}>
                  {busy ? 'Đang chuyển...' : 'Chuyển dữ liệu cũ sang đây'}
                </button>
                <button type="button" disabled={busy} onClick={() => void apply(pick.kind, 'switch')} className={plain}>
                  Bắt đầu trống, giữ dữ liệu cũ tại chỗ
                </button>
              </>
            )}
            <button type="button" disabled={busy} onClick={() => setPick(null)} className={plain}>
              Hủy
            </button>
          </div>
          {pick.hasData ? <p className="text-[12px] text-muted">Dữ liệu ở thư mục cũ vẫn giữ nguyên tại chỗ; muốn dùng lại thì đổi về thư mục cũ.</p> : null}
        </div>
      ) : null}
      {msg ? <p className="text-[12px] text-muted">{msg}</p> : null}
    </section>
  )
}

/** Ước tính và dọn dung lượng: bộ đệm, tệp tạm, ảnh thừa, lịch sử Hoàn tác, ảnh chưa thuộc dự án. */
export function CleanupSettings(): React.JSX.Element | null {
  const storage = window.api?.storage
  const refreshLibrary = useLibrary((s) => s.refresh)
  const [report, setReport] = useState<StorageReport | null>(null)
  const [scanning, setScanning] = useState(false)
  const [chosen, setChosen] = useState<Set<CleanGroupId>>(new Set())
  const [msg, setMsg] = useState('')

  const scan = useCallback(async () => {
    if (!storage) return
    setScanning(true)
    try {
      const r = await storage.scan()
      setReport(r)
      setChosen(new Set((r?.groups ?? []).filter((g) => !g.risky && g.bytes > 0).map((g) => g.id)))
    } finally {
      setScanning(false)
    }
  }, [storage])

  if (!storage) return null

  const groups = report?.groups ?? []
  const picked = groups.filter((g) => chosen.has(g.id))
  const total = picked.reduce((n, g) => n + g.bytes, 0)

  const clean = async (): Promise<void> => {
    if (!picked.length) return
    const lines = picked.map((g) => `- ${g.label}: ${formatBytes(g.bytes)}${g.risky ? ' (không lấy lại được)' : ''}`).join('\n')
    const warnLogin = picked.some((g) => g.id === 'chat-login') ? '\n\nXóa dữ liệu đăng nhập sẽ đăng xuất ChatGPT, Claude, Gemini trong app.' : ''
    if (!window.confirm(`Xóa các mục sau, khoảng ${formatBytes(total)}?\n\n${lines}${warnLogin}`)) return
    setScanning(true)
    try {
      const r = await storage.clean([...chosen])
      setMsg(r.ok ? `Đã giải phóng khoảng ${formatBytes(r.freed)}.${r.errors.length ? ` Có lỗi: ${r.errors.join('; ')}` : ''}` : r.error)
      await refreshLibrary()
    } finally {
      setScanning(false)
    }
    await scan()
  }

  return (
    <section id="don-dung-luong" className="flex scroll-mt-4 flex-col gap-3 rounded-xl border border-line bg-surface p-4">
      <div className="flex items-center gap-2">
        <h2 className="text-[14px] font-semibold">Dung lượng và dọn dẹp</h2>
        <button type="button" disabled={scanning} onClick={() => void scan()} className={`${plain} ml-auto`}>
          {scanning ? 'Đang quét...' : report ? 'Quét lại' : 'Ước tính dung lượng'}
        </button>
      </div>
      {!report ? (
        <p className="text-[12px] text-muted">Bấm Ước tính dung lượng để xem bộ đệm, tệp tạm và dữ liệu có thể xóa. Kịch bản, prompt và ảnh trong Thư viện không bị xóa trừ khi anh tự chọn mục đó.</p>
      ) : (
        <>
          <ul className="flex flex-col gap-1 text-[12px] text-muted">
            {report.usage.map((u) => (
              <li key={u.label}>
                {u.label}: <span className="font-semibold text-ink">{formatBytes(u.bytes)}</span>
                {report.quota ? ` trên hạn mức khoảng ${formatBytes(report.quota)}` : ''}
              </li>
            ))}
          </ul>
          <ul className="flex flex-col gap-2">
            {groups.map((g) => (
              <li key={g.id}>
                <label className={`flex gap-2.5 rounded-lg border p-2.5 ${g.risky ? 'border-red-200' : 'border-line'} ${g.bytes === 0 ? 'opacity-60' : ''}`}>
                  <input
                    type="checkbox"
                    disabled={g.bytes === 0 && g.count === 0}
                    checked={chosen.has(g.id)}
                    onChange={(e) =>
                      setChosen((s) => {
                        const n = new Set(s)
                        if (e.target.checked) n.add(g.id)
                        else n.delete(g.id)
                        return n
                      })
                    }
                    className="mt-0.5"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-semibold">
                      {g.label} <span className="font-normal text-muted">· {formatBytes(g.bytes)}{g.count ? `, ${g.count} mục` : ''}</span>
                    </span>
                    <span className={`block text-[12px] ${g.risky ? 'text-danger' : 'text-muted'}`}>{g.detail}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <div className="flex items-center gap-3">
            <button type="button" disabled={scanning || picked.length === 0} onClick={() => void clean()} className={primary}>
              Xóa mục đã chọn ({formatBytes(total)})
            </button>
            <span className="text-[12px] text-muted">Số dung lượng là ước tính.</span>
          </div>
        </>
      )}
      {msg ? <p className="text-[12px] text-muted">{msg}</p> : null}
    </section>
  )
}
