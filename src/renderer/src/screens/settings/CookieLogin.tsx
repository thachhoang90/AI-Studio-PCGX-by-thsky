import { useState } from 'react'
import { VENDORS, getVendor, type VendorId } from '../../../../shared/chat'

/** Bản 1.2.4: đăng nhập khung chat bằng cookie khi trang đăng nhập của hãng chặn khung nhúng (Muse là ví dụ chính). */
export function CookieLogin(): React.JSX.Element {
  const [vendor, setVendor] = useState<VendorId>('muse')
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const v = getVendor(vendor)

  const doImport = async (): Promise<void> => {
    setBusy(true)
    setMsg(null)
    const res = await window.api!.chat.importCookies(vendor, text)
    setBusy(false)
    if (res.ok) {
      setText('')
      setMsg({
        ok: true,
        text: `Đã nạp ${res.count} cookie cho ${v.name}${res.skipped ? `, bỏ ${res.skipped} cookie không thuộc ${v.name}` : ''}. Anh mở tab có khung chat, chọn ${v.name} để xem đã đăng nhập chưa.`
      })
    } else setMsg({ ok: false, text: res.error })
  }

  const doClear = async (): Promise<void> => {
    if (!window.confirm(`Xóa toàn bộ cookie của ${v.name} trong app? Khung chat ${v.name} sẽ đăng xuất.`)) return
    setBusy(true)
    const ok = await window.api!.chat.clearCookies(vendor)
    setBusy(false)
    setMsg(ok ? { ok: true, text: `Đã xóa cookie của ${v.name}. Khung chat ${v.name} đã đăng xuất.` } : { ok: false, text: 'Chưa xóa được cookie.' })
  }

  return (
    <section id="dang-nhap-cookie" className="flex scroll-mt-4 flex-col gap-3 rounded-xl border border-line bg-surface p-4">
      <h2 className="text-[14px] font-semibold">Đăng nhập khung chat bằng cookie</h2>
      <p className="text-[13px] leading-relaxed text-muted">
        Dùng khi trang đăng nhập của hãng không cho đăng nhập trong khung chat của app (hay gặp với Muse, vì Meta đăng nhập qua Facebook hoặc Instagram). Anh
        đăng nhập ở Chrome hoặc Edge của anh, xuất cookie bằng tiện ích như Cookie-Editor (chọn Export, dạng JSON), rồi dán vào đây. App nhận cả dạng JSON, dạng
        cookies.txt và dạng "tên=giá trị; tên2=giá trị2".
      </p>
      <p className="rounded-lg border border-danger/40 bg-danger/5 p-3 text-[13px] leading-relaxed">
        Cookie đăng nhập cho toàn quyền vào tài khoản của anh, giống mật khẩu. Không gửi cookie cho ai, không dán vào nơi khác. Meta (và các hãng khác) có thể
        bắt đăng nhập lại, hoặc khóa tạm tài khoản khi thấy phiên đăng nhập lạ từ máy khác. App chỉ nhận cookie thuộc tên miền của hãng đã chọn, ghi vào kho
        cookie của khung chat (mã hóa bằng tài khoản Windows), không lưu ra file thường và không đưa lên mạng.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-[13px] font-semibold" htmlFor="cookie-vendor">
          Hãng
        </label>
        <select
          id="cookie-vendor"
          value={vendor}
          onChange={(e) => {
            setVendor(e.target.value as VendorId)
            setMsg(null)
          }}
          className="rounded-lg border border-line bg-surface px-2 py-1.5 text-[13px]"
        >
          {VENDORS.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
        <span className="text-[12px] text-muted">Nhận cookie của: {v.siteDomains.join(', ')}</span>
      </div>
      <textarea
        aria-label={`Dán cookie của ${v.name}`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={5}
        spellCheck={false}
        autoComplete="off"
        placeholder='[{"name": "...", "value": "...", "domain": ".muse.ai", ...}]'
        className="w-full rounded-lg border border-line bg-surface-2 p-2 font-mono text-[12px]"
      />
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy || !text.trim()}
          onClick={() => void doImport()}
          className="rounded-lg bg-accent px-4 py-2 text-[13px] font-semibold text-on-accent disabled:opacity-50"
        >
          Nạp cookie cho {v.name}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void doClear()}
          className="rounded-lg border border-line bg-surface px-4 py-2 text-[13px] font-semibold text-danger hover:border-danger disabled:opacity-50"
        >
          Xóa cookie của {v.name}
        </button>
      </div>
      {msg ? (
        <p role="status" className={`text-[13px] font-semibold ${msg.ok ? 'text-ok' : 'text-danger'}`}>
          {msg.text}
        </p>
      ) : null}
    </section>
  )
}
