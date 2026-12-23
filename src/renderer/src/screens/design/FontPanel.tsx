import { useEffect, useRef, useState } from 'react'
import { FONT_ACCEPT, FONT_CATEGORIES, FONT_ROLES, previewFamily, type FontCategory, type FontEntry, type FontRole } from '../../../../shared/fonts'
import { formatBytes } from '../../../../shared/storage'
import { DEFAULT_SAMPLE, loadPreview, useFonts } from '../../store/fonts'

// Font chữ quy định cho tab Thiết kế (bản 1.2.2): tải lên, xem trước, công tắc chỉ dùng font quy định.

/** Công tắc "Chỉ sử dụng các bộ font chữ quy định", dùng ở đầu tab Thiết kế và ở bảng mẫu lệnh. */
export function FontSwitch({ compact = false }: { compact?: boolean }): React.JSX.Element {
  const on = useFonts((s) => s.onlyListed)
  const set = useFonts((s) => s.setOnlyListed)
  const fonts = useFonts((s) => s.fonts)
  const loaded = useFonts((s) => s.loaded)
  const refresh = useFonts((s) => s.refresh)
  useEffect(() => {
    if (!loaded) void refresh()
  }, [loaded, refresh])
  const empty = on && fonts.length === 0
  return (
    <div className={compact ? 'flex flex-col gap-1' : 'flex items-center gap-2'}>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        onClick={() => set(!on)}
        className="flex items-center gap-2 rounded-full border border-line bg-surface py-1 pr-3 pl-1 text-[12px] font-semibold hover:border-accent"
      >
        <span className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${on ? 'bg-accent' : 'bg-line'}`}>
          <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${on ? 'left-[18px]' : 'left-0.5'}`} />
        </span>
        Chỉ sử dụng các bộ font chữ quy định
      </button>
      <span className={`text-[11px] ${empty ? 'font-semibold text-danger' : 'text-muted'}`}>
        {empty
          ? 'Chưa có font nào, prompt vẫn chọn font tự do.'
          : on
            ? `Prompt chỉ dùng ${fonts.length} font đã tải lên.`
            : 'Đang tắt: prompt tự do chọn font.'}
      </span>
    </div>
  )
}

/** Nút tải font lên (nhiều file một lần). */
export function FontUploadButton({ onErrors }: { onErrors: (errors: string[]) => void }): React.JSX.Element {
  const upload = useFonts((s) => s.upload)
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const pick = async (files: FileList | null): Promise<void> => {
    if (!files?.length) return
    setBusy(true)
    onErrors(await upload([...files]))
    setBusy(false)
    if (input.current) input.current.value = ''
  }
  return (
    <>
      <input ref={input} type="file" multiple accept={FONT_ACCEPT} className="hidden" onChange={(e) => void pick(e.target.files)} aria-label="Chọn file font" />
      <button
        type="button"
        disabled={busy}
        onClick={() => input.current?.click()}
        className="rounded-lg bg-accent px-3 py-1.5 text-[13px] font-semibold text-on-accent hover:opacity-90 disabled:opacity-50"
      >
        {busy ? 'Đang tải lên...' : 'Tải font lên'}
      </button>
    </>
  )
}

function FontCard({ f, sample }: { f: FontEntry; sample: string }): React.JSX.Element {
  const update = useFonts((s) => s.update)
  const remove = useFonts((s) => s.remove)
  const [state, setState] = useState<'loading' | 'ok' | 'fail'>('loading')
  const [name, setName] = useState(f.family)
  useEffect(() => {
    let live = true
    void loadPreview(f.id).then((ok) => live && setState(ok ? 'ok' : 'fail'))
    return () => {
      live = false
    }
  }, [f.id])
  const sel = 'rounded-md border border-line bg-surface px-1.5 py-1 text-[12px]'
  return (
    <article className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-3">
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => name.trim() && name.trim() !== f.family && void update(f.id, { family: name.trim() })}
          aria-label="Tên font dùng trong prompt"
          className="min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-1 py-0.5 text-[14px] font-semibold hover:border-line focus:border-accent"
        />
        <select aria-label="Kiểu chữ" value={f.category} onChange={(e) => void update(f.id, { category: e.target.value as FontCategory })} className={sel}>
          {FONT_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
        <select aria-label="Dùng cho" value={f.role} onChange={(e) => void update(f.id, { role: e.target.value as FontRole })} className={sel}>
          {FONT_ROLES.map((r) => (
            <option key={r.id} value={r.id}>
              Dùng cho: {r.label.toLowerCase()}
            </option>
          ))}
        </select>
        <button type="button" onClick={() => void remove(f.id)} className="text-[12px] font-semibold text-muted hover:text-danger">
          Xóa
        </button>
      </div>
      <p className="break-words text-[26px] leading-snug" style={state === 'ok' ? { fontFamily: `"${previewFamily(f.id)}", sans-serif` } : undefined} lang="vi">
        {state === 'fail' ? 'Không nạp được font này để xem trước.' : sample}
      </p>
      <p className="text-[11px] text-muted">
        {f.fileName}, {f.format.toUpperCase()}, {formatBytes(f.size)}
      </p>
    </article>
  )
}

/** Bảng quản lý font: tải lên, đặt tên, kiểu, vai trò và xem trước. */
export function FontPanel(): React.JSX.Element {
  const fonts = useFonts((s) => s.fonts)
  const loaded = useFonts((s) => s.loaded)
  const refresh = useFonts((s) => s.refresh)
  const upload = useFonts((s) => s.upload)
  const sample = useFonts((s) => s.sample)
  const setSample = useFonts((s) => s.setSample)
  const [errors, setErrors] = useState<string[]>([])
  const [over, setOver] = useState(false)
  useEffect(() => {
    void refresh()
  }, [refresh])

  return (
    <div
      className={`flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto rounded-xl ${over ? 'outline-2 outline-dashed outline-accent' : ''}`}
      onDragOver={(e) => {
        if ([...e.dataTransfer.items].some((i) => i.kind === 'file')) {
          e.preventDefault()
          setOver(true)
        }
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        const files = [...e.dataTransfer.files]
        if (files.length) void upload(files).then(setErrors)
      }}
    >
      <section className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-4">
        <div className="flex flex-wrap items-center gap-3">
          <FontUploadButton onErrors={setErrors} />
        </div>
        <p className="text-[12px] leading-relaxed text-muted">
          Tải file TTF, OTF, WOFF hoặc WOFF2 (bấm nút hoặc kéo thả vào đây). App đọc tên font trong file; anh sửa tên nếu cần, chọn kiểu chữ và chỗ dùng (tiêu
          đề, nội dung, điểm nhấn). Khi bật công tắc, mọi prompt ở Theo mẫu, Gợi ý ý tưởng và Tạo ảnh của tab Thiết kế (cả mẫu lệnh ở chế độ Đăng nhập) chỉ được
          nêu các font này. AI tạo ảnh không nạp được file font, nó vẽ theo tên và kiểu chữ ghi trong prompt, nên chữ có thể chưa giống hệt; prompt ghi rõ font
          của từng khối chữ để anh ghép lại đúng font khi cần.
        </p>
        {errors.length ? (
          <ul className="text-[12px] font-semibold text-danger">
            {errors.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        ) : null}
        <label className="text-[12px] font-semibold text-muted">
          Câu xem trước
          <div className="mt-1 flex gap-2">
            <input
              value={sample}
              onChange={(e) => setSample(e.target.value)}
              className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[13px] font-normal text-ink"
            />
            <button
              type="button"
              onClick={() => setSample(DEFAULT_SAMPLE)}
              className="rounded-lg border border-line px-2 text-[12px] font-semibold hover:border-accent"
            >
              Mặc định
            </button>
          </div>
        </label>
      </section>
      {!loaded ? <p className="text-[13px] text-muted">Đang tải danh sách font...</p> : null}
      {loaded && !fonts.length ? (
        <div className="flex flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-line p-8 text-center">
          <p className="text-[14px] font-semibold">Chưa có font nào</p>
          <p className="text-[12px] text-muted">Bấm Tải font lên hoặc kéo file font vào đây.</p>
        </div>
      ) : null}
      <div className="grid gap-3 xl:grid-cols-2">
        {fonts.map((f) => (
          <FontCard key={f.id} f={f} sample={sample || DEFAULT_SAMPLE} />
        ))}
      </div>
    </div>
  )
}

/** Khối gọn cho bảng mẫu lệnh ở chế độ Đăng nhập của tab Thiết kế. */
export function FontRuleBox(): React.JSX.Element {
  const fonts = useFonts((s) => s.fonts)
  const [errors, setErrors] = useState<string[]>([])
  return (
    <section className="mt-4 flex flex-col gap-2 rounded-xl border border-line bg-surface p-3">
      <h3 className="text-[12px] font-semibold">Font chữ quy định</h3>
      <FontSwitch compact />
      {fonts.length ? <p className="text-[12px] leading-relaxed">{fonts.map((f) => f.family).join(', ')}</p> : null}
      <div className="flex items-center gap-2">
        <FontUploadButton onErrors={setErrors} />
      </div>
      {errors.length ? <p className="text-[11px] font-semibold text-danger">{errors.join(' ')}</p> : null}
      <p className="text-[11px] leading-relaxed text-muted">Xem trước và chỉnh kiểu chữ ở chế độ API, thẻ Font chữ quy định.</p>
    </section>
  )
}
