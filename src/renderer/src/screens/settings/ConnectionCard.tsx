import { useState } from 'react'
import { KINGOFAPI_ID, KINGOFAPI_URLS, type ConnectionStatus, type RelayCompat } from '../../../../shared/ai'

type Msg = { tone: 'ok' | 'error' | 'info'; text: string } | null

function MsgLine({ msg }: { msg: Msg }): React.JSX.Element {
  return (
    <p
      role="status"
      className={`min-h-[1.5em] text-[12px] leading-relaxed ${
        msg?.tone === 'ok' ? 'text-ok' : msg?.tone === 'error' ? 'text-danger' : 'text-muted'
      }`}
    >
      {msg?.text ?? ''}
    </p>
  )
}

const COMPAT_LABEL: Record<string, string> = { openai: 'kiểu OpenAI', anthropic: 'kiểu Anthropic', gemini: 'kiểu Gemini' }

/** Chọn địa chỉ của KingOfAPI: quốc tế hoặc Việt Nam, kiểu OpenAI hoặc Anthropic. */
function KingOfApiAddress({ conn, onChanged }: { conn: ConnectionStatus; onChanged: () => Promise<void> }): React.JSX.Element {
  const [msg, setMsg] = useState<Msg>(null)
  const options = (['openai', 'anthropic'] as RelayCompat[]).flatMap((compat) =>
    KINGOFAPI_URLS[compat].map((o) => ({ compat, url: o.url, label: `${o.label}, ${COMPAT_LABEL[compat]}` }))
  )
  const pick = async (compat: RelayCompat, baseUrl: string): Promise<void> => {
    const r = await window.api!.ai.updateRelay(conn.id, { compat, baseUrl })
    setMsg(r.ok ? { tone: 'info', text: 'Đã đổi địa chỉ. Bấm Thử kết nối để tải lại danh sách model.' } : { tone: 'error', text: r.error })
    await onChanged()
  }
  return (
    <fieldset className="mt-3">
      <legend className="text-[12px] font-semibold text-muted">Địa chỉ máy chủ</legend>
      <div className="mt-1 grid gap-1 sm:grid-cols-2">
        {options.map((o) => (
          <label key={o.url + o.compat} className="flex items-center gap-2 text-[13px]">
            <input
              type="radio"
              name={`addr-${conn.id}`}
              checked={conn.baseUrl === o.url && conn.compat === o.compat}
              onChange={() => void pick(o.compat, o.url)}
            />
            <span>
              {o.label} <span className="text-[11px] text-muted">{o.url}</span>
            </span>
          </label>
        ))}
      </div>
      <MsgLine msg={msg} />
    </fieldset>
  )
}

/** Sửa địa chỉ của bên trung gian anh tự thêm. */
function RelayAddress({ conn, onChanged }: { conn: ConnectionStatus; onChanged: () => Promise<void> }): React.JSX.Element {
  const [url, setUrl] = useState(conn.baseUrl)
  const [compat, setCompat] = useState<RelayCompat>(conn.compat === 'anthropic' ? 'anthropic' : 'openai')
  const [msg, setMsg] = useState<Msg>(null)
  const save = async (): Promise<void> => {
    const r = await window.api!.ai.updateRelay(conn.id, { compat, baseUrl: url })
    setMsg(r.ok ? { tone: 'info', text: 'Đã lưu địa chỉ. Bấm Thử kết nối để tải lại danh sách model.' } : { tone: 'error', text: r.error })
    await onChanged()
  }
  return (
    <div className="mt-3 flex flex-wrap items-end gap-2">
      <label className="flex min-w-64 flex-1 flex-col text-[12px] font-semibold text-muted">
        Địa chỉ gốc
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          className="mt-1 rounded-lg border border-line px-2.5 py-1.5 text-[13px] font-normal text-ink"
          spellCheck={false}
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
      <button type="button" onClick={() => void save()} className="rounded-lg border border-line px-3 py-1.5 text-[13px] font-semibold hover:border-accent">
        Lưu địa chỉ
      </button>
      <div className="w-full">
        <MsgLine msg={msg} />
      </div>
    </div>
  )
}

export function ConnectionCard({
  conn,
  canEncrypt,
  onChanged
}: {
  conn: ConnectionStatus
  canEncrypt: boolean
  onChanged: () => Promise<void>
}): React.JSX.Element {
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<Msg>(null)
  const api = window.api!.ai

  const test = async (): Promise<void> => {
    setBusy(true)
    setMsg({ tone: 'info', text: 'Đang thử kết nối...' })
    try {
      const r = await api.test(conn.id)
      setMsg(r.ok ? { tone: 'ok', text: `Kết nối được. Có ${r.models.length} model.` } : { tone: 'error', text: r.error })
      await onChanged()
    } finally {
      setBusy(false)
    }
  }

  const save = async (): Promise<void> => {
    setBusy(true)
    try {
      const r = await api.setKey(conn.id, key)
      if (!r.ok) {
        setMsg({ tone: 'error', text: r.error })
        return
      }
      setKey('')
      await onChanged()
    } finally {
      setBusy(false)
    }
    await test()
  }

  const clear = async (): Promise<void> => {
    await api.clearKey(conn.id)
    setMsg({ tone: 'info', text: 'Đã xóa khóa khỏi máy.' })
    await onChanged()
  }

  const remove = async (): Promise<void> => {
    if (!window.confirm(`Xóa ${conn.name} cùng khóa đã lưu?`)) return
    await api.removeRelay(conn.id)
    await onChanged()
  }

  const codeModels = conn.models.filter((m) => m.category === 'code').map((m) => m.id)

  return (
    <article className="rounded-xl border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-[14px] font-semibold">{conn.name}</h3>
        <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] text-muted">{COMPAT_LABEL[conn.compat]}</span>
        <span className={`ml-auto text-[12px] font-semibold ${conn.hasKey ? 'text-ok' : 'text-muted'}`}>
          {conn.hasKey ? `Đã lưu khóa ...${conn.tail}` : 'Chưa có khóa'}
        </span>
      </div>
      {conn.kind === 'relay' ? <p className="mt-1 text-[12px] text-muted">{conn.baseUrl}</p> : null}
      {conn.id === KINGOFAPI_ID ? <KingOfApiAddress conn={conn} onChanged={onChanged} /> : null}
      {conn.kind === 'relay' && conn.id !== KINGOFAPI_ID ? <RelayAddress conn={conn} onChanged={onChanged} /> : null}

      <form
        className="mt-3 flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <input
          type="password"
          autoComplete="off"
          spellCheck={false}
          aria-label={`Khóa ${conn.name}`}
          placeholder={conn.hasKey ? 'Dán khóa mới để thay' : `Dán khóa (${conn.keyHint})`}
          value={key}
          onChange={(e) => setKey(e.target.value)}
          disabled={!canEncrypt}
          className="min-w-56 flex-1 rounded-lg border border-line px-2.5 py-1.5 text-[13px]"
        />
        <button
          type="submit"
          disabled={busy || !canEncrypt || key.trim().length < 8}
          className="rounded-lg bg-accent px-3 py-1.5 text-[13px] font-semibold text-on-accent hover:opacity-90 disabled:opacity-50"
        >
          Lưu và thử
        </button>
        <button
          type="button"
          disabled={busy || !conn.hasKey}
          onClick={() => void test()}
          className="rounded-lg border border-line px-3 py-1.5 text-[13px] font-semibold hover:border-accent disabled:opacity-50"
        >
          Thử kết nối
        </button>
        {conn.hasKey ? (
          <button type="button" onClick={() => void clear()} className="px-2 py-1.5 text-[13px] font-semibold text-muted hover:text-danger">
            Xóa khóa
          </button>
        ) : null}
        {conn.kind === 'relay' ? (
          <button type="button" onClick={() => void remove()} className="px-2 py-1.5 text-[13px] font-semibold text-muted hover:text-danger">
            Xóa bên này
          </button>
        ) : null}
      </form>
      <MsgLine msg={msg} />
      {conn.models.length ? (
        <details className="text-[12px]">
          <summary className="cursor-pointer font-semibold text-muted">Xem {conn.models.length} model</summary>
          <p className="mt-1 leading-relaxed text-ink">{conn.models.map((m) => m.id).join(', ')}</p>
          {codeModels.length ? <p className="mt-1 text-muted">Bên này ghi nhóm code cho: {codeModels.join(', ')}.</p> : null}
        </details>
      ) : null}
      {conn.keyPage ? (
        <p className="mt-1 text-[12px] text-muted">
          Lấy khóa tại{' '}
          <a href={conn.keyPage} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">
            {conn.keyPage.replace(/^https:\/\//, '')}
          </a>
        </p>
      ) : null}
    </article>
  )
}
