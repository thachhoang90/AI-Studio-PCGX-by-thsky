import { useEffect, useState } from 'react'
import { KINGOFAPI_ID, KINGOFAPI_URLS, type RelayCompat } from '../../../../shared/ai'
import { hasApi, isDesktop, isWeb } from '../../platform'
import { useAi } from '../../store/ai'
import { ConnectionCard } from './ConnectionCard'
import { TaskModels } from './TaskModels'
import { WebCorsProxy, WebVault } from './WebVault'
import { CleanupSettings, FolderSettings } from './StorageSettings'
import { CookieLogin } from './CookieLogin'
import { AdminCard, LicenseCard } from './LicenseCard'

function AddRelay({ onChanged, hasKingOfApi }: { onChanged: () => Promise<void>; hasKingOfApi: boolean }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [url, setUrl] = useState('')
  const [compat, setCompat] = useState<RelayCompat>('openai')
  const [error, setError] = useState('')

  const add = async (input: { name: string; compat: RelayCompat; baseUrl: string }): Promise<void> => {
    const r = await window.api!.ai.addRelay(input)
    if (!r.ok) return setError(r.error)
    setError('')
    setOpen(false)
    setName('')
    setUrl('')
    await onChanged()
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="rounded-lg border border-line bg-surface px-3 py-1.5 text-[13px] font-semibold hover:border-accent"
        >
          Thêm bên trung gian khác
        </button>
        {!hasKingOfApi ? (
          <button
            type="button"
            onClick={() => void add({ name: 'KingOfAPI', compat: 'openai', baseUrl: KINGOFAPI_URLS.openai[0]!.url })}
            className="rounded-lg border border-line bg-surface px-3 py-1.5 text-[13px] font-semibold hover:border-accent"
          >
            Thêm lại KingOfAPI
          </button>
        ) : null}
      </div>
      {open ? (
        <form
          className="flex flex-wrap items-end gap-2 rounded-xl border border-line bg-surface p-4"
          onSubmit={(e) => {
            e.preventDefault()
            void add({ name, compat, baseUrl: url })
          }}
        >
          <label className="flex flex-col text-[12px] font-semibold text-muted">
            Tên
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 rounded-lg border border-line px-2.5 py-1.5 text-[13px] font-normal text-ink"
            />
          </label>
          <label className="flex min-w-64 flex-1 flex-col text-[12px] font-semibold text-muted">
            Địa chỉ gốc (https://...)
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              spellCheck={false}
              placeholder="https://ten-mien/v1"
              className="mt-1 rounded-lg border border-line px-2.5 py-1.5 text-[13px] font-normal text-ink"
            />
          </label>
          <label className="flex flex-col text-[12px] font-semibold text-muted">
            Kiểu API
            <select
              value={compat}
              onChange={(e) => setCompat(e.target.value as RelayCompat)}
              className="mt-1 rounded-lg border border-line bg-surface px-2 py-1.5 text-[13px] font-normal text-ink"
            >
              <option value="openai">Kiểu OpenAI</option>
              <option value="anthropic">Kiểu Anthropic</option>
            </select>
          </label>
          <button type="submit" className="rounded-lg bg-accent px-3 py-1.5 text-[13px] font-semibold text-on-accent hover:opacity-90">
            Thêm
          </button>
          {error ? <p className="w-full text-[12px] text-danger">{error}</p> : null}
        </form>
      ) : null}
    </div>
  )
}

export function SettingsScreen(): React.JSX.Element {
  const status = useAi((s) => s.status)
  const loaded = useAi((s) => s.loaded)
  const refresh = useAi((s) => s.refresh)

  useEffect(() => {
    void refresh()
  }, [refresh])

  if (!hasApi()) {
    return (
      <section className="mx-auto max-w-3xl px-6 py-6">
        <h1 className="text-[17px] font-bold">Cài đặt</h1>
        <p className="mt-3 rounded-xl border border-line bg-surface p-4 text-[13px] leading-relaxed">
          Bản web chưa lưu khóa API. Cách giữ khóa an toàn trên bản web làm ở giai đoạn 5. Hiện anh nhập khóa trong app Windows.
        </p>
      </section>
    )
  }

  if (!loaded || !status) return <p className="px-6 py-6 text-[13px] text-muted">Đang tải...</p>

  const official = status.connections.filter((c) => c.kind === 'official')
  const relays = status.connections.filter((c) => c.kind === 'relay')

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 px-6 py-6">
      <header>
        <h1 className="text-[17px] font-bold">Cài đặt</h1>
        <p className="mt-1 text-[13px] leading-relaxed text-muted">
          {isWeb()
            ? 'Bản web: khóa được mã hóa bằng mật khẩu két của anh và lưu trong trình duyệt này, không gửi về đâu ngoài bên cung cấp API. Chỉ dùng bản web trên máy của anh.'
            : 'Khóa được mã hóa bằng tài khoản Windows của anh và chỉ dùng để gửi yêu cầu từ máy này.'}{' '}
          App không hiện lại khóa, chỉ hiện 4 ký tự cuối. Thử kết nối chỉ tải danh sách model, không tốn tiền.
        </p>
        <div className="mt-3 flex flex-wrap gap-2 text-[12px]">
          {[
            ['khoa-api', 'Khóa API'],
            ...(isDesktop()
              ? [
                  ['dang-nhap-cookie', 'Đăng nhập bằng cookie'],
                  ['thu-muc-luu', 'Thư mục lưu']
                ]
              : []),
            ['don-dung-luong', 'Dung lượng và dọn dẹp'],
            ['ban-quyen', 'Bản quyền']
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => document.getElementById(id!)?.scrollIntoView({ behavior: 'smooth' })}
              className="rounded-full border border-line bg-surface px-3 py-1 font-semibold hover:border-accent"
            >
              {label}
            </button>
          ))}
        </div>
        {!status.canEncrypt && !isWeb() ? (
          <p className="mt-2 text-[13px] font-semibold text-danger">Máy này chưa mã hóa được khóa nên app không lưu khóa.</p>
        ) : null}
      </header>

      <WebVault onChanged={refresh} />

      <section id="khoa-api" className="flex scroll-mt-4 flex-col gap-3">
        <h2 className="text-[14px] font-semibold">Khóa API: bên trung gian</h2>
        {relays.map((c) => (
          <ConnectionCard key={c.id} conn={c} canEncrypt={status.canEncrypt} onChanged={refresh} />
        ))}
        <AddRelay onChanged={refresh} hasKingOfApi={relays.some((c) => c.id === KINGOFAPI_ID)} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-[14px] font-semibold">Khóa API: khóa chính thức của hãng</h2>
        {official.map((c) => (
          <ConnectionCard key={c.id} conn={c} canEncrypt={status.canEncrypt} onChanged={refresh} />
        ))}
      </section>

      <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4">
        <h2 className="text-[14px] font-semibold">Model cho từng việc</h2>
        <TaskModels status={status} onChanged={refresh} />
      </section>

      <WebCorsProxy />

      {isDesktop() ? <CookieLogin /> : null}

      <FolderSettings />

      <CleanupSettings />

      <section id="ban-quyen" className="flex scroll-mt-4 flex-col">
        <h2 className="text-[14px] font-semibold">Bản quyền</h2>
        <LicenseCard />
      </section>

      {isDesktop() ? (
        <section id="quan-tri-khoa" className="flex scroll-mt-4 flex-col">
          <h2 className="text-[14px] font-semibold">Quản trị khóa</h2>
          <AdminCard />
        </section>
      ) : null}
    </div>
  )
}
