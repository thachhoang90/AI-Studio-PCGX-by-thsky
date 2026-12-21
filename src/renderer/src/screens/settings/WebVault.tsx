import { useEffect, useState } from 'react'
import type { VaultState } from '../../../../preload/api'

const field = 'mt-1 w-full rounded-lg border border-line px-2.5 py-1.5 text-[13px]'
const primary = 'rounded-lg bg-accent px-3 py-1.5 text-[13px] font-semibold text-on-accent hover:opacity-90 disabled:opacity-50'
const plain = 'rounded-lg border border-line px-3 py-1.5 text-[13px] font-semibold hover:border-accent'

/** Bản web: két khóa có mật khẩu. Đặt mật khẩu lần đầu, sau đó mỗi lần mở trang thì nhập để mở két. */
export function WebVault({ onChanged }: { onChanged: () => Promise<void> }): React.JSX.Element | null {
  const web = window.api?.web
  const [state, setState] = useState<VaultState | null>(null)
  const [pass, setPass] = useState('')
  const [pass2, setPass2] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    void web?.vaultState().then(setState)
  }, [web])

  if (!web || !state) return null

  const done = async (): Promise<void> => {
    setPass('')
    setPass2('')
    setError('')
    setState(await web.vaultState())
    await onChanged()
  }

  const submit = async (): Promise<void> => {
    setBusy(true)
    try {
      if (state === 'none') {
        if (pass !== pass2) return setError('Hai lần nhập mật khẩu chưa khớp.')
        const r = await web.createVault(pass)
        if (!r.ok) return setError(r.error)
      } else {
        const r = await web.unlock(pass)
        if (!r.ok) return setError(r.error)
      }
      await done()
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="flex flex-col gap-2 rounded-xl border border-accent bg-accent-soft/40 p-4">
      <h2 className="text-[14px] font-semibold">Két khóa của bản web</h2>
      {state === 'open' ? (
        <>
          <p className="text-[13px]">Két đang mở. Khóa API chỉ được giải mã trong thẻ trình duyệt này; đóng thẻ là két tự khóa lại.</p>
          <div>
            <button
              type="button"
              className={plain}
              onClick={() => {
                web.lock()
                void done()
              }}
            >
              Khóa lại ngay
            </button>
          </div>
        </>
      ) : (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            void submit()
          }}
        >
          <p className="text-[13px] leading-relaxed">
            {state === 'none'
              ? 'Đặt một mật khẩu để mã hóa khóa API trên trình duyệt này. Mật khẩu không lưu ở đâu cả, mỗi lần mở trang anh nhập lại. Quên mật khẩu thì phải nhập lại các khóa.'
              : 'Nhập mật khẩu két để dùng khóa API đã lưu trên trình duyệt này.'}
          </p>
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex min-w-56 flex-1 flex-col text-[12px] font-semibold text-muted">
              Mật khẩu két
              <input type="password" autoComplete={state === 'none' ? 'new-password' : 'current-password'} value={pass} onChange={(e) => setPass(e.target.value)} className={field} />
            </label>
            {state === 'none' ? (
              <label className="flex min-w-56 flex-1 flex-col text-[12px] font-semibold text-muted">
                Nhập lại
                <input type="password" autoComplete="new-password" value={pass2} onChange={(e) => setPass2(e.target.value)} className={field} />
              </label>
            ) : null}
            <button type="submit" disabled={busy || pass.length === 0} className={primary}>
              {busy ? 'Đang xử lý...' : state === 'none' ? 'Đặt mật khẩu' : 'Mở két'}
            </button>
          </div>
          {error ? <p className="text-[12px] text-danger">{error}</p> : null}
          {state === 'locked' ? (
            <button
              type="button"
              className="self-start text-[12px] font-semibold text-muted hover:text-danger"
              onClick={() => {
                if (window.confirm('Xóa két cùng mọi khóa API đã lưu trên trình duyệt này để đặt mật khẩu mới?')) void web.resetVault().then(done)
              }}
            >
              Quên mật khẩu
            </button>
          ) : null}
        </form>
      )}
    </section>
  )
}

/** Bản web: địa chỉ chuyển tiếp cho bên trung gian không cho gọi thẳng từ trang web. */
export function WebCorsProxy(): React.JSX.Element | null {
  const web = window.api?.web
  const [value, setValue] = useState(web?.getCorsProxy() ?? '')
  const [msg, setMsg] = useState('')
  if (!web) return null
  return (
    <section className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-4">
      <h2 className="text-[14px] font-semibold">Địa chỉ chuyển tiếp (chỉ bản web, không bắt buộc)</h2>
      <p className="text-[12px] leading-relaxed text-muted">
        Trình duyệt chỉ gọi được bên trung gian nếu bên đó cho phép gọi từ trang web. Nếu Thử kết nối báo lỗi CORS, anh dựng một địa chỉ chuyển tiếp riêng theo hướng dẫn trong
        mục Hướng dẫn rồi dán vào đây. Khóa của OpenAI, Anthropic, Google chính thức vẫn gọi thẳng.
      </p>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          const r = web.setCorsProxy(value)
          setMsg(r.ok ? (value.trim() ? 'Đã lưu.' : 'Đã bỏ địa chỉ chuyển tiếp.') : r.error)
        }}
      >
        <input value={value} onChange={(e) => setValue(e.target.value)} spellCheck={false} placeholder="https://ten-cua-anh.workers.dev" className="min-w-64 flex-1 rounded-lg border border-line px-2.5 py-1.5 text-[13px]" />
        <button type="submit" className={plain}>
          Lưu
        </button>
      </form>
      {msg ? <p className="text-[12px] text-muted">{msg}</p> : null}
    </section>
  )
}
