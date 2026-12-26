// Bản 1.2.6: khóa bản quyền (người dùng nhập khóa) và tài khoản quản trị (tạo, cấp, thu hồi khóa).

import { useCallback, useEffect, useState } from 'react'
import { ADMIN_PASSWORD_MIN, LICENSE_NAME_MAX, LICENSE_STATE_TEXT, type AdminStatus, type IssuedKey, type LicenseStatus } from '../../../../shared/license'
const btn = 'inline-flex min-h-9 items-center justify-center rounded-lg px-3 text-[13px] font-semibold disabled:opacity-50'
const primaryBtn = `${btn} bg-accent text-on-accent hover:opacity-90`
const plainBtn = `${btn} border border-line bg-surface text-ink hover:bg-surface-2`

const field = 'mt-1 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-[14px]'
type Note = { tone: 'ok' | 'error' | 'info'; text: string } | null

function NoteLine({ note }: { note: Note }): React.JSX.Element | null {
  if (!note) return null
  const tone = note.tone === 'error' ? 'text-red-700 dark:text-red-300' : note.tone === 'ok' ? 'text-accent-ink' : 'text-muted'
  return (
    <p className={`mt-2 text-[13px] ${tone}`} role="status">
      {note.text}
    </p>
  )
}

export function useLicense(): { status: LicenseStatus | null; refresh: () => void } {
  const [status, setStatus] = useState<LicenseStatus | null>(null)
  const refresh = useCallback(() => {
    void window.api?.license
      .status()
      .then(setStatus)
      .catch(() => setStatus({ required: false, state: 'chua_co', info: null }))
  }, [])
  useEffect(refresh, [refresh])
  return { status, refresh }
}

/** Ô nhập khóa cho người dùng. */
export function ActivateForm({ onDone }: { onDone: () => void }): React.JSX.Element {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<Note>(null)
  return (
    <form
      className="mt-3"
      onSubmit={(e) => {
        e.preventDefault()
        setBusy(true)
        void window
          .api!.license.activate(text)
          .then((r) => {
            if (!r.ok) return setNote({ tone: 'error', text: r.error })
            setText('')
            setNote({ tone: 'ok', text: 'Đã kích hoạt.' })
            onDone()
          })
          .catch(() => setNote({ tone: 'error', text: 'Có lỗi, anh thử lại.' }))
          .finally(() => setBusy(false))
      }}
    >
      <label className="block text-[13px] font-medium" htmlFor="license-key">
        Khóa bản quyền
      </label>
      <textarea
        id="license-key"
        rows={3}
        className={`${field} font-mono text-[13px]`}
        placeholder="AIS1-....."
        value={text}
        spellCheck={false}
        onChange={(e) => setText(e.target.value)}
      />
      <button type="submit" className={`${primaryBtn} mt-2`} disabled={busy || !text.trim()}>
        Kích hoạt
      </button>
      <NoteLine note={note} />
    </form>
  )
}

/** Mục Bản quyền ở Cài đặt. */
export function LicenseCard(): React.JSX.Element {
  const { status, refresh } = useLicense()
  if (!status) return <div className="mt-3 text-[13px] text-muted">Đang đọc...</div>
  const { info } = status
  return (
    <div className="mt-3 rounded-xl border border-line bg-surface p-5" data-testid="ban-quyen">
      {!status.required && (
        <p className="text-[13px] text-muted">
          Bản app này chưa bật khóa bản quyền nên ai cũng dùng được. Khóa sẽ được bật từ bản dựng có khóa công khai của tài khoản quản trị (xem mục Quản trị
          khóa bên dưới).
        </p>
      )}
      {info ? (
        <div className="text-[14px]">
          <p>
            <span className={status.state === 'hop_le' ? 'text-accent-ink' : 'text-red-700 dark:text-red-300'}>{LICENSE_STATE_TEXT[status.state]}</span>
            {status.state === 'sai_chu_ky' && !status.required ? ' (bản này chưa có khóa công khai để kiểm)' : ''}.
          </p>
          <p className="mt-1 text-[13px] text-muted">
            Cấp cho {info.ten}, ngày {info.cap}
            {info.han ? `, dùng đến hết ngày ${info.han}` : ', không hết hạn'}. Mã khóa {info.id}.
          </p>
          <button
            type="button"
            className={`${plainBtn} mt-3`}
            onClick={() => {
              void window.api!.license.remove().then(refresh)
            }}
          >
            Gỡ khóa khỏi máy này
          </button>
        </div>
      ) : (
        status.required && <p className="text-[14px]">{LICENSE_STATE_TEXT[status.state]}.</p>
      )}
      {(!info || status.state !== 'hop_le') && <ActivateForm onDone={refresh} />}
    </div>
  )
}

function IssuedRow({ k, onChanged }: { k: IssuedKey; onChanged: () => void }): React.JSX.Element {
  const [copied, setCopied] = useState(false)
  return (
    <li className="border-t border-line py-3 first:border-t-0" data-key-id={k.id}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-[14px] font-medium">
          {k.ten}
          {k.thu_hoi && <span className="ml-2 text-[12px] text-red-700 dark:text-red-300">đã thu hồi</span>}
        </span>
        <span className="text-[12px] text-muted">
          Mã {k.id}, cấp {k.cap}
          {k.han ? `, hết hạn ${k.han}` : ', không hết hạn'}
        </span>
      </div>
      {k.ghi_chu && <p className="mt-1 text-[12px] text-muted">{k.ghi_chu}</p>}
      <code className="mt-2 block break-all rounded-lg bg-canvas px-3 py-2 text-[12px]">{k.khoa}</code>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          className={plainBtn}
          onClick={() => {
            void window.api!.clipboard.writeText(k.khoa).then((ok) => setCopied(ok))
          }}
        >
          {copied ? 'Đã chép' : 'Chép khóa'}
        </button>
        <button
          type="button"
          className={plainBtn}
          onClick={() => {
            void window.api!.admin.revoke(k.id, !k.thu_hoi).then(onChanged)
          }}
        >
          {k.thu_hoi ? 'Bỏ thu hồi' : 'Thu hồi'}
        </button>
      </div>
    </li>
  )
}

/** Tài khoản quản trị: tạo trên máy của quản trị, đăng nhập bằng mật khẩu, cấp và thu hồi khóa. */
export function AdminCard(): React.JSX.Element {
  const [st, setSt] = useState<AdminStatus | null>(null)
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [ten, setTen] = useState('')
  const [han, setHan] = useState('')
  const [ghiChu, setGhiChu] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<Note>(null)
  const [copied, setCopied] = useState(false)

  const refresh = useCallback(() => {
    void window.api?.admin
      .status()
      .then(setSt)
      .catch(() => undefined)
  }, [])
  useEffect(refresh, [refresh])

  const run = (work: () => Promise<Note>): void => {
    setBusy(true)
    void work()
      .then(setNote)
      .catch(() => setNote({ tone: 'error', text: 'Có lỗi, anh thử lại.' }))
      .finally(() => {
        setBusy(false)
        refresh()
      })
  }

  if (!st) return <div className="mt-3 text-[13px] text-muted">Đang đọc...</div>

  if (!st.exists) {
    return (
      <div className="mt-3 rounded-xl border border-line bg-surface p-5" data-testid="quan-tri">
        <p className="text-[13px] text-muted">
          Chỉ người cấp khóa mới cần mục này. Tạo tài khoản quản trị trên máy của anh: app tạo một cặp khóa, khóa bí mật được khóa bằng mật khẩu anh đặt và chỉ
          nằm trên máy này. Quên mật khẩu thì không lấy lại được, nên anh lưu mật khẩu ở chỗ an toàn và sao lưu file quản trị sau khi tạo.
        </p>
        <form
          className="mt-3 grid gap-3 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (pw !== pw2) return setNote({ tone: 'error', text: 'Hai lần nhập mật khẩu chưa khớp.' })
            run(async () => {
              const r = await window.api!.admin.create(pw)
              if (!r.ok) return { tone: 'error', text: r.error }
              setPw('')
              setPw2('')
              return { tone: 'ok', text: 'Đã tạo tài khoản quản trị và đăng nhập.' }
            })
          }}
        >
          <label className="text-[13px] font-medium">
            Mật khẩu quản trị (ít nhất {ADMIN_PASSWORD_MIN} ký tự)
            <input type="password" className={field} value={pw} autoComplete="new-password" onChange={(e) => setPw(e.target.value)} />
          </label>
          <label className="text-[13px] font-medium">
            Nhập lại mật khẩu
            <input type="password" className={field} value={pw2} autoComplete="new-password" onChange={(e) => setPw2(e.target.value)} />
          </label>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <button type="submit" className={primaryBtn} disabled={busy || pw.length < ADMIN_PASSWORD_MIN}>
              Tạo tài khoản quản trị
            </button>
            <button
              type="button"
              className={plainBtn}
              disabled={busy || !pw}
              onClick={() =>
                run(async () => {
                  const r = await window.api!.admin.importBackup(pw)
                  if (!r.ok) return { tone: 'error', text: r.error }
                  if (r.canceled) return null
                  setPw('')
                  setPw2('')
                  return { tone: 'ok', text: 'Đã nhận file quản trị và đăng nhập.' }
                })
              }
            >
              Nhận file quản trị đã sao lưu
            </button>
          </div>
        </form>
        <p className="mt-2 text-[12px] text-muted">Nhận file sao lưu: nhập mật khẩu của file đó vào ô đầu rồi bấm nút Nhận file.</p>
        <NoteLine note={note} />
      </div>
    )
  }

  if (!st.loggedIn) {
    return (
      <div className="mt-3 rounded-xl border border-line bg-surface p-5" data-testid="quan-tri">
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            run(async () => {
              const r = await window.api!.admin.login(pw)
              if (!r.ok) return { tone: 'error', text: r.error }
              setPw('')
              return null
            })
          }}
        >
          <label className="min-w-64 flex-1 text-[13px] font-medium">
            Mật khẩu quản trị
            <input type="password" className={field} value={pw} autoComplete="current-password" onChange={(e) => setPw(e.target.value)} />
          </label>
          <button type="submit" className={primaryBtn} disabled={busy || !pw}>
            Đăng nhập quản trị
          </button>
        </form>
        <NoteLine note={note} />
      </div>
    )
  }

  const active = st.issued.filter((k) => !k.thu_hoi).length
  return (
    <div className="mt-3 rounded-xl border border-line bg-surface p-5" data-testid="quan-tri">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-[15px] font-semibold">Đang đăng nhập quản trị</h3>
        <div className="flex gap-2">
          <button
            type="button"
            className={plainBtn}
            onClick={() =>
              run(async () => {
                const r = await window.api!.admin.exportBackup()
                if (!r.ok) return { tone: 'error', text: r.error }
                return r.canceled ? null : { tone: 'ok', text: 'Đã lưu file sao lưu. File vẫn cần mật khẩu mới dùng được.' }
              })
            }
          >
            Sao lưu file quản trị
          </button>
          <button type="button" className={plainBtn} onClick={() => run(async () => (await window.api!.admin.logout(), null))}>
            Đăng xuất
          </button>
        </div>
      </div>

      <div className="mt-3 rounded-lg bg-canvas p-3 text-[13px]">
        <p className="font-medium">Khóa công khai của tài khoản này</p>
        <code className="mt-1 block break-all text-[12px]" data-testid="khoa-cong-khai">
          {st.publicKey}
        </code>
        <p className="mt-1 text-muted">
          {st.embedded
            ? 'Bản app này đã có khóa công khai này, khóa anh cấp dùng được ngay.'
            : 'Bản app này chưa có khóa công khai này. Khóa anh cấp chỉ dùng được ở bản dựng có khóa công khai (không phải bí mật, chép gửi người dựng app được).'}
        </p>
        <button
          type="button"
          className={`${plainBtn} mt-2`}
          onClick={() => {
            void window.api!.clipboard.writeText(st.publicKey).then((ok) => setCopied(ok))
          }}
        >
          {copied ? 'Đã chép' : 'Chép khóa công khai'}
        </button>
      </div>

      <h3 className="mt-5 text-[15px] font-semibold">Cấp khóa mới</h3>
      <form
        className="mt-2 grid gap-3 sm:grid-cols-3"
        onSubmit={(e) => {
          e.preventDefault()
          run(async () => {
            const r = await window.api!.admin.issue({ ten, han, ghi_chu: ghiChu })
            if (!r.ok) return { tone: 'error', text: r.error }
            setTen('')
            setHan('')
            setGhiChu('')
            return { tone: 'ok', text: `Đã cấp khóa cho ${r.key.ten}. Bấm Chép khóa ở danh sách bên dưới để gửi họ.` }
          })
        }}
      >
        <label className="text-[13px] font-medium">
          Tên người dùng
          <input className={field} value={ten} maxLength={LICENSE_NAME_MAX} placeholder="Ví dụ: Nguyễn Văn A" onChange={(e) => setTen(e.target.value)} />
        </label>
        <label className="text-[13px] font-medium">
          Hết hạn (để trống là không hết hạn)
          <input type="date" className={field} value={han} onChange={(e) => setHan(e.target.value)} />
        </label>
        <label className="text-[13px] font-medium">
          Ghi chú (chỉ anh thấy)
          <input className={field} value={ghiChu} maxLength={200} onChange={(e) => setGhiChu(e.target.value)} />
        </label>
        <div className="sm:col-span-3">
          <button type="submit" className={primaryBtn} disabled={busy || !ten.trim()}>
            Tạo khóa
          </button>
        </div>
      </form>
      <NoteLine note={note} />

      <h3 className="mt-5 text-[15px] font-semibold">
        Khóa đã cấp ({st.issued.length}, còn dùng {active})
      </h3>
      <p className="mt-1 text-[12px] text-muted">
        Thu hồi ở đây là ghi lại trên máy anh. Khóa bị thu hồi chỉ ngừng chạy ở bản app dựng sau đó (app không gọi máy chủ để kiểm).
      </p>
      {st.issued.some((k) => k.thu_hoi) && (
        <button
          type="button"
          className={`${plainBtn} mt-2`}
          onClick={() => {
            const ids = st.issued.filter((k) => k.thu_hoi).map((k) => k.id)
            void window.api!.clipboard.writeText(ids.join(', '))
            setNote({ tone: 'info', text: `Đã chép ${ids.length} mã khóa đã thu hồi để đưa vào bản dựng sau.` })
          }}
        >
          Chép mã các khóa đã thu hồi
        </button>
      )}
      {st.issued.length > 0 ? (
        <ul className="mt-2">
          {st.issued.map((k) => (
            <IssuedRow key={k.id} k={k} onChanged={refresh} />
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-[13px] text-muted">Chưa cấp khóa nào.</p>
      )}
    </div>
  )
}
