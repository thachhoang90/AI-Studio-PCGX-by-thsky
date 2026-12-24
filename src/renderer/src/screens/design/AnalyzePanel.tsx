import { useMemo, useState } from 'react'
import type { TaskChoice } from '../../../../shared/ai'
import { ANALYZE_SYSTEM, buildAnalyzeRequest, parseAnalysis, type AnalyzeMode } from '../../../../shared/analysis'
import { ASPECTS, PROMPT_PARTS, TARGETS, type Aspect, type TargetModel } from '../../../../shared/promptTool'
import { CopyButton, Palette } from '../../components/CopyButton'
import { useFontRule } from '../../store/fonts'
import { runStreamJob, useJob, useSessionState } from '../../store/jobs'
import { ImageDrop, makeThumb, type PickedImage } from '../../components/ImageDrop'
import { ModelPicker } from '../../components/ModelPicker'
import { useDesign, type AnalysisResult } from '../../store/design'
import type { RefImage } from '../../store/imageGen'
import { usePromptTool } from '../../store/promptTool'

const label = 'text-[12px] font-semibold text-muted'
const chip = (on: boolean): string =>
  `rounded-full border px-2.5 py-1 text-[12px] font-medium ${on ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line bg-surface text-ink hover:border-accent'}`

function timeLabel(ms: number): string {
  const d = new Date(ms)
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `${pad(d.getHours())}:${pad(d.getMinutes())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`
}

function Block({ title, text, copy = true }: { title: string; text: string; copy?: boolean }): React.JSX.Element | null {
  if (!text) return null
  return (
    <section className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <h3 className="text-[13px] font-semibold">{title}</h3>
        {copy ? (
          <span className="ml-auto">
            <CopyButton text={text} />
          </span>
        ) : null}
      </div>
      <p className="whitespace-pre-wrap rounded-lg border border-line bg-surface p-3 text-[13px] leading-relaxed">{text}</p>
    </section>
  )
}

function AnalysisView({ a, onMakeImage }: { a: AnalysisResult; onMakeImage: (prompt: string, refs: RefImage[]) => void }): React.JSX.Element {
  const update = useDesign((s) => s.updateAnalysis)
  const original = useDesign((s) => s.originals[a.id])
  const [withRef, setWithRef] = useState(true)
  const hasParts = PROMPT_PARTS.some((p) => a.parts[p.key])
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {a.thumb ? <img src={a.thumb} alt="Ảnh đã phân tích" className="h-14 w-14 rounded-md border border-line object-cover" /> : null}
        <span className="text-[12px] text-muted">
          {a.model || 'Dán từ trang chat'}, {timeLabel(a.at)}
        </span>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {original ? (
            <label className="flex items-center gap-1.5 text-[12px]">
              <input type="checkbox" checked={withRef} onChange={(e) => setWithRef(e.target.checked)} />
              Kèm ảnh gốc làm tham chiếu
            </label>
          ) : null}
          <button
            type="button"
            onClick={() => onMakeImage(a.prompt, original && withRef ? [{ image: original, preview: a.thumb, label: 'Ảnh gốc đã phân tích' }] : [])}
            className="rounded-lg bg-accent px-3 py-1 text-[12px] font-semibold text-on-accent hover:opacity-90"
          >
            Tạo ảnh từ prompt này
          </button>
        </div>
      </div>
      <section className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <h3 className="text-[13px] font-semibold">Prompt để tạo lại (tiếng Anh)</h3>
          <span className="ml-auto">
            <CopyButton text={a.prompt} />
          </span>
        </div>
        <textarea
          aria-label="Prompt để tạo lại"
          rows={6}
          value={a.prompt}
          onChange={(e) => update(a.id, { prompt: e.target.value })}
          className="w-full rounded-lg border border-line bg-surface p-3 text-[13px] leading-relaxed"
        />
        {a.promptVi ? <p className="text-[12px] leading-relaxed text-muted">Bản dịch: {a.promptVi}</p> : null}
      </section>
      <Block title="Mô tả chi tiết" text={a.description} />
      {a.palette.length ? (
        <section className="flex flex-col gap-1">
          <h3 className="text-[13px] font-semibold">Bảng màu</h3>
          <Palette colors={a.palette} />
        </section>
      ) : null}
      {a.texts.length ? <Block title="Chữ trong ảnh" text={a.texts.join('\n')} /> : null}
      <Block title="Bố cục" text={a.layout} copy={false} />
      <Block title="Kiểu chữ" text={a.typography} copy={false} />
      <Block title="Nên tránh (negative prompt)" text={a.negative} />
      {hasParts ? (
        <details className="rounded-lg border border-line bg-surface p-3">
          <summary className="cursor-pointer text-[13px] font-semibold">Từng phần của prompt</summary>
          <dl className="mt-2 grid grid-cols-[140px_1fr] gap-x-3 gap-y-1 text-[12px]">
            {PROMPT_PARTS.filter((p) => a.parts[p.key]).map((p) => (
              <div key={p.key} className="contents">
                <dt className="text-muted">{p.label}</dt>
                <dd>{a.parts[p.key]}</dd>
              </div>
            ))}
          </dl>
        </details>
      ) : null}
      {a.notes ? <p className="text-[12px] text-muted">Ghi chú của AI: {a.notes}</p> : null}
    </div>
  )
}

/**
 * Phân tích ảnh: anh đưa một ảnh, AI (GPT hoặc Gemini đọc được ảnh) trả về mô tả chính xác và prompt để tạo lại.
 * Câu trả lời chép từ trang chat (chế độ Đăng nhập) cũng dán vào đây được.
 */
export function AnalyzePanel({
  mode,
  onMakeImage,
  children
}: {
  mode: AnalyzeMode
  onMakeImage: (prompt: string, refs: RefImage[]) => void
  children?: (a: AnalysisResult) => React.ReactNode
}): React.JSX.Element {
  const all = useDesign((s) => s.analyses)
  const analyses = useMemo(() => all.filter((a) => a.mode === mode), [all, mode])
  const activeId = useDesign((s) => s.activeAnalysis[mode])
  const setActive = useDesign((s) => s.setActiveAnalysis)
  const add = useDesign((s) => s.addAnalysis)
  const remove = useDesign((s) => s.removeAnalysis)
  // Ảnh, lựa chọn, lời báo và việc đang chạy giữ ngoài màn hình (bản 1.2.3): chuyển thẻ hay mục rồi quay lại vẫn còn.
  const k = `phan-tich:${mode}`
  const [image, setImage] = useSessionState<PickedImage | null>(`${k}:anh`, null)
  const [focus, setFocus] = useSessionState(`${k}:chu-y`, '')
  const [target, setTarget] = useSessionState<TargetModel>(`${k}:dich`, 'gemini')
  const [aspect, setAspect] = useSessionState<Aspect>(`${k}:kho`, mode === 'thiet-ke' ? '4:5' : '16:9')
  const [choice, setChoice] = useSessionState<TaskChoice | null>(`${k}:model`, null)
  const job = useJob(k)
  const busy = job ? { handle: job.handle!, chars: job.text.length } : null
  const [error, setError] = useSessionState(`${k}:loi`, '')
  const [note, setNote] = useSessionState(`${k}:bao`, '')
  const [pasteOpen, setPasteOpen] = useState(false)
  const [pasted, setPasted] = useState('')
  const rule = useFontRule()

  const active = analyses.find((a) => a.id === activeId) ?? null
  const make = (p: string, refs: RefImage[]): void => {
    usePromptTool.getState().setInput({ aspect })
    onMakeImage(p, refs)
  }

  const run = async (): Promise<void> => {
    if (!image) return
    setError('')
    setNote('')
    const text = buildAnalyzeRequest({ mode, target, focus, aspect }, rule)
    const r = await runStreamJob(
      k,
      { task: 'phan_tich', ...(choice ? { conn: choice.conn, model: choice.model } : {}) },
      { system: ANALYZE_SYSTEM, messages: [{ role: 'user', text, images: [image.image] }] }
    )
    if (!r.ok) {
      setError(/image|vision|multimodal|modalit/i.test(r.error) ? `${r.error} Model này có thể không đọc được ảnh; anh chọn model GPT hoặc Gemini.` : r.error)
      return
    }
    if (r.stopped) return setNote('Đã dừng.')
    const parsed = parseAnalysis(r.text)
    if (!parsed) return setError('Model không trả về đúng khuôn phân tích. Anh thử lại hoặc chọn model khác (GPT, Gemini).')
    add({ ...parsed, model: r.model, mode, focus, thumb: await makeThumb(image.preview) }, image.image)
    setNote(r.truncated ? 'Câu trả lời bị cắt vì quá dài, có thể thiếu vài mục.' : '')
  }

  const usePasted = (): void => {
    const parsed = parseAnalysis(pasted)
    if (!parsed) return setError('Chưa đọc được. Câu trả lời phải là khối JSON theo mẫu lệnh Phân tích ảnh ở chế độ Đăng nhập.')
    add({ ...parsed, model: '', mode, focus: '', thumb: '' })
    setPasted('')
    setPasteOpen(false)
    setError('')
  }

  return (
    <div className="flex min-h-0 flex-1 gap-4">
      <aside className="flex w-80 shrink-0 flex-col gap-3 overflow-y-auto pr-1">
        <h2 className="text-[13px] font-semibold">{mode === 'thiet-ke' ? 'Bước 1: phân tích mẫu thiết kế' : 'Phân tích ảnh'}</h2>
        <ImageDrop
          value={image}
          onChange={setImage}
          hint={mode === 'thiet-ke' ? 'Đưa ảnh mẫu thiết kế (poster, banner, ảnh bìa).' : 'Đưa ảnh cần phân tích.'}
        />
        <label className={label}>
          Cần chú ý thêm (không bắt buộc)
          <input
            value={focus}
            onChange={(e) => setFocus(e.target.value)}
            placeholder={mode === 'thiet-ke' ? 'bố cục và kiểu chữ tiêu đề' : 'ánh sáng, chất liệu vải'}
            className="mt-1 w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[13px] font-normal text-ink placeholder:text-muted/70"
          />
        </label>
        <div>
          <p className={label}>Prompt viết cho</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {TARGETS.map((t) => (
              <button key={t.id} type="button" onClick={() => setTarget(t.id)} className={chip(target === t.id)}>
                {t.label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className={label}>Khổ ảnh</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {ASPECTS.map((a) => (
              <button key={a} type="button" onClick={() => setAspect(a)} className={chip(aspect === a)}>
                {a}
              </button>
            ))}
          </div>
        </div>
        <ModelPicker task="phan_tich" value={choice} onChange={setChoice} />
        {busy ? (
          <button
            type="button"
            onClick={busy.handle.stop}
            className="rounded-lg border border-line px-3 py-2 text-[13px] font-semibold hover:border-danger hover:text-danger"
          >
            Dừng ({busy.chars} ký tự)
          </button>
        ) : (
          <button
            type="button"
            disabled={!image}
            onClick={() => void run()}
            className="rounded-lg bg-accent px-3 py-2 text-[13px] font-semibold text-on-accent hover:opacity-90 disabled:opacity-50"
          >
            Phân tích
          </button>
        )}
        <button type="button" onClick={() => setPasteOpen((v) => !v)} className="self-start text-[12px] font-semibold text-accent hover:underline">
          {pasteOpen ? 'Đóng ô dán' : 'Dán kết quả từ trang chat'}
        </button>
        {pasteOpen ? (
          <div className="flex flex-col gap-1.5">
            <p className="text-[11px] leading-relaxed text-muted">
              Ở chế độ Đăng nhập, chọn mẫu lệnh Phân tích ảnh, tự đính ảnh vào khung chat rồi gửi. Chép câu trả lời (khối JSON) dán vào đây.
            </p>
            <textarea
              rows={4}
              value={pasted}
              onChange={(e) => setPasted(e.target.value)}
              className="w-full rounded-lg border border-line bg-surface p-2 font-mono text-[11px]"
            />
            <button
              type="button"
              disabled={!pasted.trim()}
              onClick={usePasted}
              className="self-start rounded-lg border border-line px-3 py-1 text-[12px] font-semibold hover:border-accent disabled:opacity-50"
            >
              Đọc kết quả
            </button>
          </div>
        ) : null}
        {analyses.length ? (
          <section className="mt-1 flex flex-col gap-1">
            <h3 className="text-[12px] font-semibold text-muted">Đã phân tích ({analyses.length})</h3>
            {analyses.map((a) => (
              <div
                key={a.id}
                className={`group flex items-center gap-2 rounded-lg border px-2 py-1.5 ${a.id === activeId ? 'border-accent bg-accent-soft' : 'border-line bg-surface'}`}
              >
                {a.thumb ? <img src={a.thumb} alt="" className="h-8 w-8 rounded object-cover" /> : null}
                <button type="button" onClick={() => setActive(mode, a.id)} className="min-w-0 flex-1 truncate text-left text-[12px]">
                  {a.description.slice(0, 80)}
                </button>
                <button
                  type="button"
                  onClick={() => remove(a.id)}
                  className="text-[11px] font-semibold text-muted opacity-0 group-hover:opacity-100 hover:text-danger"
                >
                  Xóa
                </button>
              </div>
            ))}
          </section>
        ) : null}
      </aside>
      <section className="flex min-w-0 flex-1 flex-col gap-3 overflow-y-auto pr-1">
        {error ? (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-[13px] text-danger">
            {error}
          </p>
        ) : null}
        {busy ? (
          <p className="flex items-center gap-2 text-[13px] text-muted">
            <span aria-hidden="true" className="inline-block h-2 w-2 animate-pulse rounded-full bg-accent" />
            AI đang xem ảnh và viết mô tả...
          </p>
        ) : active ? (
          <>
            <AnalysisView a={active} onMakeImage={make} />
            {children?.(active)}
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line p-8 text-center">
            <p className="text-[14px] font-semibold">
              {mode === 'thiet-ke' ? 'Đưa một mẫu thiết kế anh thích rồi bấm Phân tích' : 'Đưa một ảnh rồi bấm Phân tích'}
            </p>
            <p className="max-w-md text-[12px] leading-relaxed text-muted">
              AI trả về mô tả chi tiết, bảng màu, chữ có trong ảnh{mode === 'thiet-ke' ? ', bố cục, kiểu chữ' : ''} và prompt tiếng Anh để tạo lại bằng AI. Cần
              model đọc được ảnh: GPT hoặc Gemini.
            </p>
          </div>
        )}
        {note ? <p className="text-[12px] text-muted">{note}</p> : null}
      </section>
    </div>
  )
}
