import { zipSync } from 'fflate'
import { useEffect, useMemo, useState } from 'react'
import type { TaskChoice } from '../../../../shared/ai'
import { estimateBatch } from '../../../../shared/batch'
import { formatUsd } from '../../../../shared/cost'
import { GEMINI_IMAGE_MODELS, IMAGE_ASPECTS } from '../../../../shared/imageGen'
import { WaitSelect } from '../../components/AiProgress'
import { ModelPicker } from '../../components/ModelPicker'
import { saveFile } from '../../lib/files'
import { useAi } from '../../store/ai'
import { useBatch, type BatchScene } from '../../store/batch'
import { useLibrary } from '../../store/library'
import { useSessionState } from '../../store/jobs'
import { useUi } from '../../store/ui'
import { ImageThumb, ImageViewer } from '../library/ImageThumb'

const label = 'text-[12px] font-semibold text-muted'
const field = 'mt-1 w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[13px] font-normal text-ink placeholder:text-muted/70'
const chip = (on: boolean): string =>
  `rounded-full border px-2.5 py-1 text-[12px] font-medium ${on ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line bg-surface text-ink hover:border-accent'}`
const plain = 'rounded-lg border border-line bg-surface px-3 py-1.5 text-[12px] font-semibold hover:border-accent disabled:opacity-50'

const STATUS: Record<BatchScene['status'], { text: string; cls: string }> = {
  cho: { text: 'Chờ', cls: 'bg-surface-2 text-muted' },
  dang: { text: 'Đang tạo', cls: 'bg-accent-soft text-accent-ink' },
  xong: { text: 'Xong', cls: 'bg-emerald-50 text-ok' },
  loi: { text: 'Lỗi', cls: 'bg-red-50 text-danger' }
}

function SceneCard({ sc, busy, onView }: { sc: BatchScene; busy: boolean; onView: (id: string) => void }): React.JSX.Element {
  const update = useBatch((s) => s.updateScene)
  const run = useBatch((s) => s.run)
  const st = STATUS[sc.status]
  return (
    <article className={`flex flex-col gap-2 rounded-xl border bg-surface p-3 ${sc.include ? 'border-line' : 'border-dashed border-line opacity-60'}`}>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1.5 text-[13px] font-semibold">
          <input type="checkbox" checked={sc.include} onChange={(e) => update(sc.no, { include: e.target.checked })} />
          Cảnh {sc.no}
        </label>
        {sc.time ? <span className="text-[12px] text-muted">{sc.time}</span> : null}
        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${st.cls}`}>{st.text}</span>
        <span className="text-[11px] text-muted">{sc.byAi ? 'Prompt AI viết' : 'Prompt ghép nhanh'}</span>
        <button type="button" disabled={busy || !sc.prompt.trim()} onClick={() => void run(sc.no)} className={`${plain} ml-auto`}>
          {sc.images.length ? 'Tạo lại cảnh này' : 'Tạo cảnh này'}
        </button>
      </div>
      {sc.visual ? <p className="text-[12px] leading-relaxed text-muted">Hình trong kịch bản: {sc.visual}</p> : null}
      <textarea
        aria-label={`Prompt cảnh ${sc.no}`}
        rows={3}
        value={sc.prompt}
        onChange={(e) => update(sc.no, { prompt: e.target.value })}
        className="w-full rounded-lg border border-line bg-surface p-2 text-[12px] leading-relaxed"
      />
      {sc.promptVi ? <p className="text-[12px] text-muted">Ý chính: {sc.promptVi}</p> : null}
      {sc.error ? <p className="text-[12px] text-danger">{sc.error}</p> : null}
      {sc.images.length ? (
        <div className="flex flex-wrap gap-2">
          {sc.images.map((id) => (
            <button key={id} type="button" onClick={() => onView(id)} title="Xem lớn" className="overflow-hidden rounded-lg border border-line">
              <ImageThumb id={id} alt={`Ảnh cảnh ${sc.no}`} className="h-24 w-24 bg-surface-2 object-contain" />
            </button>
          ))}
        </div>
      ) : null}
    </article>
  )
}

/** Tạo ảnh hàng loạt từ kịch bản: mỗi cảnh một hoặc hai ảnh, xem ước tính trước khi chạy (bản 1.2.8). */
export function BatchPanel(): React.JSX.Element {
  const b = useBatch()
  const library = useLibrary((s) => s.data)
  const cost = useLibrary((s) => s.cost)
  const refreshLibrary = useLibrary((s) => s.refresh)
  const status = useAi((s) => s.status)
  const refreshAi = useAi((s) => s.refresh)
  const setSection = useUi((s) => s.setSection)
  const [choice, setChoice] = useSessionState<TaskChoice | null>('hang-loat:model', null)
  const [pickId, setPickId] = useSessionState('hang-loat:chon', '')
  const [pasteOpen, setPasteOpen] = useState(false)
  const [pasted, setPasted] = useState('')
  const [viewing, setViewing] = useState<string | null>(null)
  const [zipNote, setZipNote] = useState('')

  useEffect(() => {
    void refreshLibrary()
    void refreshAi()
    void useLibrary.getState().refreshCost()
  }, [refreshLibrary, refreshAi])

  const scripts = useMemo(() => (library?.items ?? []).filter((i) => i.kind === 'script').sort((a, b2) => b2.updatedAt - a.updatedAt), [library])
  const projects = library?.projects ?? []
  const active = library?.activeProject ?? ''
  const hasGoogle = Boolean(status?.connections.find((c) => c.id === 'google')?.hasKey)
  const chosen = b.scenes.filter((x) => x.include)
  const waiting = chosen.filter((x) => x.status !== 'xong')
  const est = estimateBatch(waiting.length, b.perScene, cost?.prices ?? {}, b.model)
  const doneCount = chosen.filter((x) => x.status === 'xong').length
  const busy = b.running || b.writing

  const loadPicked = (): void => {
    const item = scripts.find((i) => i.id === pickId) ?? scripts[0]
    if (item) b.load(item.text, item.title, item.id)
  }

  const zipAll = async (): Promise<void> => {
    const files: Record<string, Uint8Array> = {}
    for (const sc of b.scenes) {
      let k = 1
      for (const id of [...sc.images].reverse()) {
        const url = await window.api?.library.image(id)
        if (!url) continue
        const mime = /^data:([^;,]+)/.exec(url)?.[1] ?? 'image/png'
        const bin = atob(url.slice(url.indexOf(',') + 1))
        const bytes = new Uint8Array(bin.length)
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
        files[`canh-${String(sc.no).padStart(2, '0')}-${k++}.${mime.includes('jpeg') ? 'jpg' : mime.includes('webp') ? 'webp' : 'png'}`] = bytes
      }
    }
    if (!Object.keys(files).length) return setZipNote('Chưa có ảnh nào để tải.')
    const r = await saveFile(`${b.title || 'anh-hang-loat'} - anh theo canh`, 'zip', zipSync(files, { level: 0 }))
    setZipNote(r.message)
  }

  return (
    <div className="flex min-h-0 flex-1 gap-4">
      <aside className="flex w-80 shrink-0 flex-col gap-3 overflow-y-auto pr-1">
        <h2 className="text-[13px] font-semibold">Bước 1: chọn kịch bản</h2>
        {scripts.length ? (
          <div className="flex gap-2">
            <select
              aria-label="Kịch bản trong Thư viện"
              value={pickId || scripts[0]!.id}
              onChange={(e) => setPickId(e.target.value)}
              className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-2 py-1.5 text-[13px]"
            >
              {scripts.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title || 'Kịch bản chưa đặt tên'}
                </option>
              ))}
            </select>
            <button type="button" disabled={busy} onClick={loadPicked} className={plain}>
              Lấy cảnh
            </button>
          </div>
        ) : (
          <p className="text-[12px] text-muted">Thư viện chưa có kịch bản. Viết ở mục Viết kịch bản, hoặc dán kịch bản vào ô bên dưới.</p>
        )}
        <button type="button" onClick={() => setPasteOpen((v) => !v)} className="self-start text-[12px] font-semibold text-accent hover:underline">
          {pasteOpen ? 'Đóng ô dán' : 'Dán kịch bản khác'}
        </button>
        {pasteOpen ? (
          <div className="flex flex-col gap-1.5">
            <textarea
              aria-label="Dán kịch bản"
              rows={5}
              value={pasted}
              onChange={(e) => setPasted(e.target.value)}
              placeholder={'## Cảnh 1 (0:00 - 0:05)\n- Hình: ...\n- Lời: ...'}
              className="w-full rounded-lg border border-line bg-surface p-2 text-[12px]"
            />
            <button
              type="button"
              disabled={!pasted.trim() || busy}
              onClick={() => {
                if (b.load(pasted, pasted.match(/^#\s+(.+)$/m)?.[1]?.trim() ?? 'Kịch bản dán', '')) {
                  setPasted('')
                  setPasteOpen(false)
                }
              }}
              className={`${plain} self-start`}
            >
              Lấy cảnh từ đoạn dán
            </button>
          </div>
        ) : null}

        <h2 className="mt-1 text-[13px] font-semibold">Bước 2: phong cách chung</h2>
        <label className={label}>
          Phong cách cho mọi ảnh
          <input
            value={b.style.style}
            onChange={(e) => b.setStyle({ style: e.target.value })}
            placeholder="hoạt hình 2D màu ấm, nét đơn giản"
            className={field}
          />
        </label>
        <label className={label}>
          Nhân vật, bối cảnh giữ giống nhau
          <textarea
            rows={3}
            value={b.style.characters}
            onChange={(e) => b.setStyle({ characters: e.target.value })}
            placeholder="Lan, cô gái 25 tuổi, tóc ngắn đen, áo vàng; quán phở nhỏ ở Hà Nội"
            className={field}
          />
        </label>
        <div>
          <p className={label}>Khổ ảnh</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {IMAGE_ASPECTS.map((a) => (
              <button key={a} type="button" onClick={() => b.setStyle({ aspect: a })} className={chip(b.style.aspect === a)}>
                {a}
              </button>
            ))}
          </div>
        </div>
        <label className="flex items-center gap-2 text-[12px]">
          <input type="checkbox" checked={b.style.withText} onChange={(e) => b.setStyle({ withText: e.target.checked })} />
          Vẽ cả dòng "Chữ trên màn hình" vào ảnh
        </label>
        <button
          type="button"
          disabled={busy || !b.scenes.length}
          onClick={b.rebuildQuick}
          className={`${plain} self-start`}
          title="Ghép lại prompt từ mô tả trong kịch bản và phong cách chung, không gọi AI"
        >
          Ghép lại prompt nhanh
        </button>
        <div className="flex flex-col gap-2 rounded-lg border border-line p-2.5">
          <p className="text-[12px] leading-relaxed text-muted">
            AI đọc các cảnh và viết prompt tiếng Anh chi tiết, giữ nhân vật và phong cách giống nhau (việc Chuẩn hoá prompt ảnh).
          </p>
          <ModelPicker task="chuan_hoa" value={choice} onChange={setChoice} />
          <WaitSelect />
          <button
            type="button"
            disabled={busy || !chosen.length}
            onClick={() => void b.writePrompts(choice)}
            className="rounded-lg bg-accent px-3 py-1.5 text-[13px] font-semibold text-on-accent hover:opacity-90 disabled:opacity-50"
          >
            {b.writing ? 'AI đang viết prompt...' : `AI viết prompt cho ${chosen.length} cảnh`}
          </button>
        </div>

        <h2 className="mt-1 text-[13px] font-semibold">Bước 3: tạo ảnh</h2>
        <label className={label}>
          Model ảnh (Gemini)
          <select value={b.model} onChange={(e) => b.setModel(e.target.value)} className={field}>
            {GEMINI_IMAGE_MODELS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-2 text-[12px]">
          <span className="text-muted">Số ảnh mỗi cảnh</span>
          {[1, 2].map((n) => (
            <button key={n} type="button" onClick={() => b.setPerScene(n)} className={chip(b.perScene === n)}>
              {n}
            </button>
          ))}
        </div>
        <label className={label}>
          Lưu vào dự án
          <select value={active} onChange={(e) => void window.api?.projects.setActive(e.target.value).then(() => refreshLibrary())} className={field}>
            <option value="">Chưa gom vào dự án</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        {b.title && !projects.some((p) => p.name === b.title) ? (
          <button
            type="button"
            onClick={() =>
              void window.api?.projects.create(b.title).then(async (r) => {
                if (r.ok) await window.api?.projects.setActive(r.project.id)
                await refreshLibrary()
              })
            }
            className="self-start text-[12px] font-semibold text-accent hover:underline"
          >
            Tạo dự án mới tên "{b.title.slice(0, 40)}"
          </button>
        ) : null}
        {!hasGoogle ? (
          <p className="text-[12px] text-danger">
            Tạo ảnh cần khóa Google (Gemini) chính thức.{' '}
            <button type="button" onClick={() => setSection('cai-dat')} className="font-semibold text-accent hover:underline">
              Vào Cài đặt
            </button>
          </p>
        ) : null}
      </aside>

      <section className="flex min-w-0 flex-1 flex-col gap-3 overflow-y-auto pr-1">
        {b.scenes.length ? (
          <>
            <div className="sticky top-0 z-10 flex flex-col gap-2 rounded-xl border border-line bg-surface p-3 shadow-sm">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[14px] font-semibold">{b.title || 'Kịch bản'}</h2>
                <span className="text-[12px] text-muted">
                  {b.scenes.length} cảnh, chọn {chosen.length}, xong {doneCount}
                </span>
                <div className="ml-auto flex flex-wrap gap-2">
                  <button type="button" disabled={busy} onClick={() => b.setAll(true)} className={plain}>
                    Chọn hết
                  </button>
                  <button type="button" disabled={busy} onClick={() => b.setAll(false)} className={plain}>
                    Bỏ chọn hết
                  </button>
                  <button type="button" onClick={() => void zipAll()} className={plain}>
                    Tải ảnh (.zip)
                  </button>
                </div>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
                <div className="h-full bg-accent transition-all" style={{ width: `${chosen.length ? (doneCount / chosen.length) * 100 : 0}%` }} />
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[12px]">
                <p>
                  Ước tính: <span className="font-semibold">{est.images} ảnh</span> ({waiting.length} cảnh chưa xong x {b.perScene} ảnh), {est.calls} lượt gọi
                  Google,{' '}
                  {est.total !== null ? (
                    <span className="font-semibold">khoảng {formatUsd(est.total)}</span>
                  ) : (
                    <span className="text-muted">chưa có giá mỗi ảnh của {b.model} (nhập ở Thư viện, thẻ Chi phí)</span>
                  )}
                  .
                </p>
                <div className="ml-auto flex gap-2">
                  {b.running ? (
                    <button
                      type="button"
                      onClick={b.stop}
                      disabled={b.stopAsked}
                      className="rounded-lg border border-line px-3 py-1.5 text-[13px] font-semibold hover:border-danger hover:text-danger disabled:opacity-50"
                    >
                      {b.stopAsked ? 'Dừng sau cảnh này...' : 'Dừng'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={b.writing || !waiting.length || !hasGoogle}
                      onClick={() => void b.run()}
                      className="rounded-lg bg-accent px-3 py-1.5 text-[13px] font-semibold text-on-accent hover:opacity-90 disabled:opacity-50"
                    >
                      {doneCount ? `Chạy tiếp ${est.images} ảnh` : `Tạo ${est.images} ảnh`}
                    </button>
                  )}
                </div>
              </div>
              {b.error ? (
                <p role="alert" className="rounded-lg bg-red-50 p-2.5 text-[13px] text-danger">
                  {b.error}
                </p>
              ) : null}
              {b.note ? <p className="text-[12px] text-muted">{b.note}</p> : null}
              {zipNote ? <p className="text-[12px] text-muted">{zipNote}</p> : null}
            </div>
            {b.scenes.map((sc) => (
              <SceneCard key={sc.no} sc={sc} busy={busy} onView={setViewing} />
            ))}
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line p-8 text-center">
            <p className="text-[14px] font-semibold">Chọn một kịch bản rồi bấm Lấy cảnh</p>
            <p className="max-w-md text-[12px] leading-relaxed text-muted">
              App tách kịch bản thành từng cảnh (theo dòng "## Cảnh 1", "- Hình:"), ghép sẵn prompt cho mỗi cảnh. Anh có thể cho AI viết prompt tiếng Anh chi
              tiết, sửa từng cảnh, xem ước tính số ảnh và chi phí, rồi tạo lần lượt. Ảnh tự lưu vào Thư viện, vào dự án anh chọn.
            </p>
            {b.error ? <p className="text-[12px] text-danger">{b.error}</p> : null}
          </div>
        )}
      </section>
      {viewing ? <ImageViewer id={viewing} onClose={() => setViewing(null)} /> : null}
    </div>
  )
}
