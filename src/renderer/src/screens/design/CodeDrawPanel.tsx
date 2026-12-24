import { useEffect, useState } from 'react'
import { DRAW_ASPECTS, DRAW_KINDS, DRAW_SIZES, svgSize, type DrawAspect } from '../../../../shared/codeDraw'
import { ModelPicker } from '../../components/ModelPicker'
import { saveFile } from '../../lib/files'
import { svgDataUrl, svgToPng, withUploadedFonts } from '../../lib/svgRender'
import { copyText } from '../../platform'
import { useCodeDraw, type CodeDraw } from '../../store/codeDraw'
import { useFonts } from '../../store/fonts'
import { useLibrary } from '../../store/library'

// Tab Thiết kế, thẻ Vẽ bằng mã (bản 1.2.3).

const label = 'text-[12px] font-semibold text-muted'
const field = 'mt-1 w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[13px] font-normal text-ink placeholder:text-muted/70'
const btn = 'rounded-lg border border-line bg-surface px-2.5 py-1 text-[12px] font-semibold hover:border-accent disabled:opacity-50'
const chip = (on: boolean): string =>
  `rounded-full border px-2.5 py-1 text-[12px] font-medium ${on ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line bg-surface text-ink hover:border-accent'}`

function DrawCard({ d }: { d: CodeDraw }): React.JSX.Element {
  const fonts = useFonts((s) => s.fonts)
  const job = useCodeDraw((s) => s.job)
  const revise = useCodeDraw((s) => s.revise)
  const setCurrent = useCodeDraw((s) => s.setCurrent)
  const remove = useCodeDraw((s) => s.remove)
  const refreshLibrary = useLibrary((s) => s.refresh)
  const v = d.versions[d.current]!
  const [full, setFull] = useState('')
  const [instruction, setInstruction] = useState('')
  const [note, setNote] = useState('')
  const size = svgSize(v.svg, d.aspect)

  useEffect(() => {
    let live = true
    void withUploadedFonts(v.svg, fonts).then((s) => live && setFull(s))
    return () => {
      live = false
    }
  }, [v.svg, fonts])

  const png = async (scale: number): Promise<Uint8Array | null> => {
    try {
      return await svgToPng(full, size.w, size.h, scale)
    } catch (err) {
      setNote(err instanceof Error ? err.message : 'Không vẽ được ảnh PNG.')
      return null
    }
  }
  const downloadPng = async (): Promise<void> => {
    const bytes = await png(2)
    if (bytes) setNote((await saveFile(d.title, 'png', bytes)).message)
  }
  const downloadSvg = async (): Promise<void> => setNote((await saveFile(d.title, 'svg', new TextEncoder().encode(full))).message)
  const toLibrary = async (): Promise<void> => {
    const bytes = await png(2)
    if (!bytes || !window.api) return
    const r = await window.api.library.saveImage({
      png: bytes,
      text: `Vẽ bằng mã: ${d.title}${v.note ? ` (sửa: ${v.note})` : ''}`,
      model: v.model,
      aspect: d.aspect
    })
    setNote(r.ok ? 'Đã lưu ảnh PNG vào Thư viện.' : r.error)
    if (r.ok) void refreshLibrary()
  }
  const busyHere = job?.drawId === d.id

  return (
    <article className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-[13px] font-semibold">{d.title}</h3>
        <span className="text-[11px] text-muted">
          {d.source}, {size.w} x {size.h}, {v.model}
        </span>
        {d.versions.length > 1 ? (
          <span className="ml-auto flex gap-1">
            {d.versions.map((x, i) => (
              <button key={x.at} type="button" title={x.note || 'Bản đầu'} onClick={() => setCurrent(d.id, i)} className={chip(i === d.current)}>
                Bản {i + 1}
              </button>
            ))}
          </span>
        ) : null}
      </div>
      {v.note ? <p className="text-[12px] text-muted">Sửa: {v.note}</p> : null}
      <div className="flex justify-center rounded-lg bg-surface-2 p-2">
        {full ? (
          <img src={svgDataUrl(full)} alt={d.title} className="max-h-[520px] max-w-full rounded shadow" style={{ aspectRatio: `${size.w} / ${size.h}` }} />
        ) : (
          <p className="p-8 text-[12px] text-muted">Đang dựng hình...</p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={!full} onClick={() => void downloadPng()} className={btn}>
          Tải PNG
        </button>
        <button type="button" disabled={!full} onClick={() => void downloadSvg()} className={btn}>
          Tải SVG
        </button>
        <button type="button" disabled={!full} onClick={() => void toLibrary()} className={btn}>
          Lưu vào Thư viện
        </button>
        <button type="button" onClick={() => void copyText(v.svg).then((ok) => setNote(ok ? 'Đã chép mã SVG.' : 'Chưa chép được.'))} className={btn}>
          Chép mã
        </button>
        <button type="button" onClick={() => remove(d.id)} className="ml-auto text-[12px] font-semibold text-muted hover:text-danger">
          Xóa
        </button>
      </div>
      <div className="flex gap-2">
        <input
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && instruction.trim() && !job) {
              void revise(d.id, instruction)
              setInstruction('')
            }
          }}
          placeholder="Sửa bằng lời: chữ tiêu đề to hơn, nền chuyển xanh đậm, thêm biểu tượng ly cà phê"
          className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[13px]"
        />
        <button
          type="button"
          disabled={!!job || !instruction.trim()}
          onClick={() => {
            void revise(d.id, instruction)
            setInstruction('')
          }}
          className="rounded-lg bg-accent px-3 py-1.5 text-[13px] font-semibold text-on-accent hover:opacity-90 disabled:opacity-50"
        >
          {busyHere ? 'Đang sửa...' : 'Sửa'}
        </button>
      </div>
      {note ? <p className="text-[12px] text-muted">{note}</p> : null}
      <details>
        <summary className="cursor-pointer text-[12px] font-semibold text-muted">Xem mã SVG</summary>
        <pre className="mt-1 max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-surface-2 p-2 font-mono text-[11px]">{v.svg}</pre>
      </details>
    </article>
  )
}

/** Thẻ Vẽ bằng mã: model chữ viết SVG, app vẽ thành ảnh. Chữ Việt đúng dấu, dùng được font quy định. */
export function CodeDrawPanel(): React.JSX.Element {
  const s = useCodeDraw()
  const fontsOn = useFonts((x) => x.onlyListed && x.fonts.length > 0)
  const b = s.brief
  return (
    <div className="flex min-h-0 flex-1 gap-4">
      <aside className="flex w-80 shrink-0 flex-col gap-3 overflow-y-auto pr-1">
        <p className="rounded-lg border border-line bg-surface p-2.5 text-[12px] leading-relaxed text-muted">
          AI viết thiết kế dạng mã SVG, app vẽ ra ảnh PNG. Chữ tiếng Việt in đúng dấu{fontsOn ? ' và đúng các font quy định đã tải lên' : ''}, tốn ít token,
          dùng được khóa KingOfAPI. Hợp với poster, banner, thiệp, infographic, logo, bìa có chữ. Không hợp với ảnh chụp, cảnh vật hay nhân vật vẽ chi tiết;
          những loại đó dùng thẻ Tạo ảnh hoặc chat Gemini, Grok.
        </p>
        <div>
          <p className={label}>Loại thiết kế</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {DRAW_KINDS.map((k) => (
              <button key={k.id} type="button" onClick={() => s.setBrief({ kind: k.id })} className={chip(b.kind === k.id)}>
                {k.label}
              </button>
            ))}
          </div>
        </div>
        <label className={label}>
          Chủ đề
          <textarea
            rows={2}
            value={b.topic}
            onChange={(e) => s.setBrief({ topic: e.target.value })}
            placeholder="Khai trương quán cà phê Mộc, phố cổ Hà Nội"
            className={field}
          />
        </label>
        <label className={label}>
          Chữ trên thiết kế, mỗi dòng một khối
          <textarea
            rows={4}
            value={b.texts}
            onChange={(e) => s.setBrief({ texts: e.target.value })}
            placeholder={'KHAI TRƯƠNG\nGiảm 30% tuần đầu\n12 Hàng Bạc, từ 7h sáng'}
            className={field}
          />
        </label>
        <label className={label}>
          Màu
          <input value={b.colors} onChange={(e) => s.setBrief({ colors: e.target.value })} placeholder="nâu cà phê, kem, điểm vàng" className={field} />
        </label>
        <label className={label}>
          Phong cách
          <input value={b.style} onChange={(e) => s.setBrief({ style: e.target.value })} placeholder="tối giản, ấm áp, hình khối mềm" className={field} />
        </label>
        <label className={label}>
          Mong muốn khác
          <input
            value={b.notes}
            onChange={(e) => s.setBrief({ notes: e.target.value })}
            placeholder="có hình ly cà phê bốc khói vẽ đơn giản"
            className={field}
          />
        </label>
        <div>
          <p className={label}>Khổ</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {DRAW_ASPECTS.map((a) => (
              <button
                key={a}
                type="button"
                title={DRAW_SIZES[a].label}
                onClick={() => s.setBrief({ aspect: a as DrawAspect })}
                className={chip(b.aspect === a)}
              >
                {a}
              </button>
            ))}
          </div>
        </div>
        <ModelPicker task="ve_ma" value={s.choice} onChange={s.setChoice} />
        {s.job ? (
          <button
            type="button"
            onClick={s.stop}
            className="rounded-lg border border-line px-3 py-2 text-[13px] font-semibold hover:border-danger hover:text-danger"
          >
            Dừng ({s.job.chars} ký tự)
          </button>
        ) : (
          <button
            type="button"
            disabled={!b.topic.trim() && !b.texts.trim()}
            onClick={() => void s.draw(b)}
            className="rounded-lg bg-accent px-3 py-2 text-[13px] font-semibold text-on-accent hover:opacity-90 disabled:opacity-50"
          >
            Vẽ thiết kế
          </button>
        )}
        {s.error ? <p className="text-[12px] font-semibold text-danger">{s.error}</p> : null}
      </aside>
      <section className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pr-1">
        {s.job && !s.job.drawId ? (
          <p className="rounded-lg bg-accent-soft px-3 py-2 text-[12px] font-semibold text-accent-ink">AI đang vẽ ({s.job.chars} ký tự mã)...</p>
        ) : null}
        {!s.draws.length && !s.job ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line p-8 text-center">
            <p className="text-[14px] font-semibold">Điền chủ đề và chữ rồi bấm Vẽ thiết kế</p>
            <p className="max-w-md text-[12px] text-muted">
              Hoặc ở thẻ Theo mẫu có sẵn và Gợi ý ý tưởng, bấm Vẽ bằng mã. Mỗi bản vẽ sửa tiếp bằng lời, tải PNG, SVG hoặc lưu vào Thư viện.
            </p>
          </div>
        ) : null}
        {s.draws.map((d) => (
          <DrawCard key={d.id} d={d} />
        ))}
      </section>
    </div>
  )
}
