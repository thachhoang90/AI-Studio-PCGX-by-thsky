import { useRef, useState } from 'react'
import type { AskImage, TaskChoice } from '../../../../shared/ai'
import {
  ASPECTS,
  PROMPT_PARTS,
  STANDARDIZE_SYSTEM,
  STYLE_PRESETS,
  TARGETS,
  assemblePrompt,
  buildStandardizeRequest,
  parseStandardized,
  type PartKey
} from '../../../../shared/promptTool'
import { ModelPicker } from '../../components/ModelPicker'
import { TabCard } from '../../components/TabCard'
import { imageToAsk } from '../../lib/image'
import { runStreamJob, useJob, useSessionState } from '../../store/jobs'
import { copyText } from '../../platform'
import { useInbox } from '../../store/inbox'
import { useImageGen } from '../../store/imageGen'
import { usePromptTool, type PromptResult } from '../../store/promptTool'
import { ImagePanel } from '../image/ImagePanel'
import { useDesign } from '../../store/design'
import { AnalyzePanel } from '../design/AnalyzePanel'
import { BatchPanel } from '../image/BatchPanel'

const label = 'text-[12px] font-semibold text-muted'
const chip = (on: boolean): string =>
  `rounded-full border px-2.5 py-1 text-[12px] font-medium ${on ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line bg-surface text-ink hover:border-accent'}`

function CopyButton({ text, children = 'Chép' }: { text: string; children?: React.ReactNode }): React.JSX.Element {
  const [done, setDone] = useState(false)
  return (
    <button
      type="button"
      onClick={() =>
        void copyText(text).then((ok) => {
          setDone(ok)
          setTimeout(() => setDone(false), 1500)
        })
      }
      className="rounded-lg border border-line px-3 py-1 text-[12px] font-semibold hover:border-accent"
    >
      {done ? 'Đã chép' : children}
    </button>
  )
}

function ResultView({ r, onNote, onMakeImage }: { r: PromptResult; onNote: (s: string) => void; onMakeImage: (prompt: string) => void }): React.JSX.Element {
  const update = usePromptTool((s) => s.update)
  const aspect = usePromptTool((s) => s.aspect)
  const target = usePromptTool((s) => s.target)
  const addInbox = useInbox((s) => s.addText)

  const setPart = (key: PartKey, value: string): void => update(r.id, { parts: { ...r.parts, [key]: value } })
  const hasParts = PROMPT_PARTS.some((p) => r.parts[p.key])

  return (
    <div className="flex flex-col gap-4">
      <TabCard
        title="Prompt"
        memory="chuan-hoa:prompt"
        actions={
          <>
            <span className="text-[11px] text-muted">{r.model}</span>
            <button
              type="button"
              onClick={() => onMakeImage(r.prompt)}
              className="rounded-lg bg-accent px-3 py-1 text-[12px] font-semibold text-on-accent hover:opacity-90"
            >
              Tạo ảnh từ prompt này
            </button>
            <button
              type="button"
              onClick={() => {
                const x = addInbox(r.prompt, 'tao-anh')
                onNote(x.ok ? 'Đã đưa prompt vào Hộp nhận.' : x.reason === 'duplicate' ? 'Prompt này đã có trong Hộp nhận.' : 'Chưa đưa vào được.')
              }}
              className="rounded-lg border border-line px-3 py-1 text-[12px] font-semibold hover:border-accent"
            >
              Đưa vào Hộp nhận
            </button>
          </>
        }
        tabs={[
          {
            id: 'en',
            label: 'Tiếng Anh',
            copy: r.prompt,
            content: (
              <textarea
                aria-label="Prompt tiếng Anh"
                rows={5}
                value={r.prompt}
                onChange={(e) => update(r.id, { prompt: e.target.value })}
                className="w-full rounded-lg border border-line bg-surface p-3 text-[13px] leading-relaxed"
              />
            )
          },
          {
            id: 'vi',
            label: 'Bản dịch tiếng Việt',
            copy: r.promptVi,
            content: r.promptVi ? (
              <p className="text-[13px] leading-relaxed">
                {r.promptVi}
                {r.edited ? <span className="block pt-1 text-[11px] text-amber-800">Anh đã sửa sau khi AI viết, bản dịch có thể không còn khớp.</span> : null}
              </p>
            ) : null
          }
        ]}
      />
      {r.notes ? <p className="text-[12px] text-muted">Ghi chú của AI: {r.notes}</p> : null}

      {hasParts ? (
        <section className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-[13px] font-semibold">Từng phần của prompt</h2>
            <button
              type="button"
              onClick={() => {
                const p = assemblePrompt(r.parts, aspect, target)
                if (p) update(r.id, { prompt: p })
                onNote('Đã ghép lại prompt từ các ô.')
              }}
              className="ml-auto rounded-lg border border-line px-3 py-1 text-[12px] font-semibold hover:border-accent"
            >
              Ghép lại prompt từ các ô
            </button>
          </div>
          <div className="grid gap-2 md:grid-cols-2">
            {PROMPT_PARTS.map((p) => (
              <label key={p.key} className={label}>
                {p.label} <span className="font-normal">({p.en})</span>
                <textarea
                  rows={2}
                  value={r.parts[p.key]}
                  onChange={(e) => setPart(p.key, e.target.value)}
                  className="mt-1 w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[12px] font-normal text-ink"
                />
              </label>
            ))}
          </div>
        </section>
      ) : null}

      {r.variants.length ? (
        <section className="flex flex-col gap-2">
          <h2 className="text-[13px] font-semibold">Phương án khác</h2>
          {r.variants.map((v, i) => (
            <div key={i} className="rounded-lg border border-line bg-surface p-3">
              <div className="mb-1 flex items-center">
                <span className="text-[12px] font-semibold text-accent">{v.label}</span>
                <span className="ml-auto">
                  <CopyButton text={v.prompt} />
                </span>
              </div>
              <p className="text-[13px] leading-relaxed">{v.prompt}</p>
            </div>
          ))}
        </section>
      ) : null}
    </div>
  )
}

export function PromptToolScreen(): React.JSX.Element {
  const s = usePromptTool()
  // Ảnh, model, lời báo và việc đang chạy giữ ngoài màn hình (bản 1.2.3): chuyển thẻ hay mục không làm mất.
  const [choice, setChoice] = useSessionState<TaskChoice | null>('chuan-hoa:model', null)
  const [image, setImage] = useSessionState<{ image: AskImage; preview: string } | null>('chuan-hoa:anh', null)
  const job = useJob('chuan-hoa')
  const busy = job?.handle ? { handle: job.handle, chars: job.text.length } : null
  const [error, setError] = useSessionState('chuan-hoa:loi', '')
  const [note, setNote] = useSessionState('chuan-hoa:bao', '')
  const tab = useDesign((x) => x.imageTab)
  const setTab = useDesign((x) => x.setImageTab)
  const setPendingRefs = useImageGen((x) => x.setPendingRefs)
  const setImagePrompt = useImageGen((x) => x.setPrompt)
  const fileRef = useRef<HTMLInputElement>(null)

  const active = s.results.find((r) => r.id === s.activeId) ?? null

  const pickImage = async (file: Blob | null | undefined): Promise<void> => {
    if (!file) return
    try {
      setImage(await imageToAsk(file))
      setError('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không đọc được ảnh.')
    }
  }

  const run = async (): Promise<void> => {
    if (!s.description.trim() && !image) return
    setError('')
    setNote('')
    const text = buildStandardizeRequest({ description: s.description, style: s.style, aspect: s.aspect, target: s.target, withImage: Boolean(image) })
    const r = await runStreamJob(
      'chuan-hoa',
      { task: 'chuan_hoa', ...(choice ? { conn: choice.conn, model: choice.model } : {}) },
      { system: STANDARDIZE_SYSTEM, messages: [{ role: 'user', text, ...(image ? { images: [image.image] } : {}) }] }
    )
    if (!r.ok) {
      setError(image && /image|vision|multimodal/i.test(r.error) ? `${r.error} Model này có thể không đọc được ảnh, anh thử model Claude hoặc GPT.` : r.error)
      return
    }
    if (r.stopped) {
      setNote('Đã dừng.')
      return
    }
    const parsed = parseStandardized(r.text)
    if (!parsed) {
      setError('Model không trả về prompt nào. Anh thử lại hoặc chọn model khác.')
      return
    }
    s.add({ ...parsed, model: r.model, description: usePromptTool.getState().description })
    useDesign.getState().setImageTab('prompt')
    setNote(r.truncated ? 'Câu trả lời bị cắt vì quá dài, có thể thiếu phương án khác.' : '')
  }

  const tabsRow = (
    <div role="tablist" aria-label="Chuẩn hoá, phân tích hoặc tạo ảnh" className="flex self-start rounded-lg border border-line bg-surface p-0.5">
      {(
        [
          ['prompt', 'Chuẩn hoá prompt'],
          ['analyze', 'Phân tích ảnh'],
          ['image', 'Tạo ảnh'],
          ['batch', 'Hàng loạt từ kịch bản']
        ] as const
      ).map(([id, text]) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={tab === id}
          onClick={() => setTab(id)}
          className={`rounded-md px-4 py-1 text-[12px] font-semibold ${tab === id ? 'bg-accent-soft text-accent-ink' : 'text-muted hover:text-ink'}`}
        >
          {text}
        </button>
      ))}
    </div>
  )

  if (tab === 'batch') {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        {tabsRow}
        <BatchPanel />
      </div>
    )
  }

  if (tab === 'analyze') {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        {tabsRow}
        <AnalyzePanel
          mode="anh"
          onMakeImage={(p, refs) => {
            setImagePrompt(p)
            setPendingRefs(refs)
            setTab('image')
          }}
        />
      </div>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 gap-4">
      <aside
        className="flex w-80 shrink-0 flex-col gap-3 overflow-y-auto pr-1"
        onPaste={(e) => {
          const file = [...e.clipboardData.items].find((i) => i.type.startsWith('image/'))?.getAsFile()
          if (file) {
            e.preventDefault()
            void pickImage(file)
          }
        }}
      >
        <h2 className="text-[13px] font-semibold">Chuẩn hoá prompt ảnh</h2>
        <label className={label}>
          {image ? 'Muốn đổi gì so với ảnh mẫu' : 'Mô tả ngắn'}
          <textarea
            rows={4}
            value={s.description}
            onChange={(e) => s.setInput({ description: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void run()
            }}
            placeholder={image ? 'đổi thành buổi tối, thêm mưa' : 'cô gái đạp xe qua phố cổ Hà Nội buổi sáng mùa thu'}
            className="mt-1 w-full rounded-lg border border-line bg-surface px-2.5 py-2 text-[13px] font-normal text-ink placeholder:text-muted/70"
          />
        </label>
        <div>
          <p className={label}>Phong cách</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {STYLE_PRESETS.map((p) => (
              <button key={p} type="button" onClick={() => s.setInput({ style: s.style === p ? '' : p })} className={chip(s.style === p)}>
                {p}
              </button>
            ))}
          </div>
          <input
            aria-label="Phong cách khác"
            value={STYLE_PRESETS.includes(s.style) ? '' : s.style}
            onChange={(e) => s.setInput({ style: e.target.value })}
            placeholder="Hoặc gõ phong cách khác"
            className="mt-1.5 w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[12px] placeholder:text-muted/70"
          />
        </div>
        <div>
          <p className={label}>Khổ ảnh</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {ASPECTS.map((a) => (
              <button key={a} type="button" onClick={() => s.setInput({ aspect: a })} className={chip(s.aspect === a)}>
                {a}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className={label}>Dùng cho</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {TARGETS.map((t) => (
              <button key={t.id} type="button" onClick={() => s.setInput({ target: t.id })} className={chip(s.target === t.id)}>
                {t.label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className={label}>Ảnh mẫu (không bắt buộc)</p>
          {image ? (
            <div className="mt-1 flex items-start gap-2">
              <img src={image.preview} alt="Ảnh mẫu" className="max-h-28 max-w-40 rounded-lg border border-line object-contain" />
              <button type="button" onClick={() => setImage(null)} className="text-[12px] font-semibold text-muted hover:text-danger">
                Bỏ ảnh
              </button>
            </div>
          ) : (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                void pickImage(e.dataTransfer.files[0])
              }}
              className="mt-1 rounded-lg border border-dashed border-line p-3 text-center text-[12px] text-muted"
            >
              Kéo ảnh vào đây, dán bằng Ctrl+V, hoặc{' '}
              <button type="button" onClick={() => fileRef.current?.click()} className="font-semibold text-accent hover:underline">
                chọn ảnh
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  void pickImage(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
            </div>
          )}
        </div>
        <ModelPicker task="chuan_hoa" value={choice} onChange={setChoice} />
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
            disabled={!s.description.trim() && !image}
            onClick={() => void run()}
            className="rounded-lg bg-accent px-3 py-2 text-[13px] font-semibold text-on-accent hover:opacity-90 disabled:opacity-50"
          >
            Chuẩn hoá (Ctrl+Enter)
          </button>
        )}
        {s.results.length ? (
          <section className="mt-2 flex flex-col gap-1">
            <h2 className="text-[13px] font-semibold">Đã chuẩn hoá ({s.results.length})</h2>
            {s.results.map((r) => (
              <div
                key={r.id}
                className={`group flex items-center gap-2 rounded-lg border px-2.5 py-1.5 ${r.id === s.activeId ? 'border-accent bg-accent-soft' : 'border-line bg-surface'}`}
              >
                <button type="button" onClick={() => s.setActive(r.id)} className="min-w-0 flex-1 truncate text-left text-[12px]">
                  {r.description || r.prompt}
                </button>
                <button
                  type="button"
                  onClick={() => s.remove(r.id)}
                  className="text-[11px] font-semibold text-muted opacity-0 group-hover:opacity-100 hover:text-danger"
                >
                  Xóa
                </button>
              </div>
            ))}
          </section>
        ) : null}
      </aside>

      <section className="flex min-w-0 flex-1 flex-col gap-3 overflow-y-auto">
        {tabsRow}
        {tab === 'image' ? (
          <ImagePanel />
        ) : (
          <>
            {error ? (
              <p role="alert" className="rounded-lg bg-red-50 p-3 text-[13px] text-danger">
                {error}
              </p>
            ) : null}
            {busy ? (
              <p className="flex items-center gap-2 text-[13px] text-muted">
                <span aria-hidden="true" className="inline-block h-2 w-2 animate-pulse rounded-full bg-accent" />
                Đang chuẩn hoá prompt...
              </p>
            ) : active ? (
              <ResultView
                r={active}
                onNote={setNote}
                onMakeImage={(p) => {
                  setImagePrompt(p)
                  setTab('image')
                }}
              />
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line p-8 text-center">
                <p className="text-[14px] font-semibold">Gõ một câu mô tả ngắn bằng tiếng Việt rồi bấm Chuẩn hoá</p>
                <p className="max-w-md text-[12px] leading-relaxed text-muted">
                  AI viết prompt tiếng Anh chi tiết, chia từng phần để anh sửa, kèm bản dịch và hai phương án khác. Có ảnh mẫu thì AI mô tả ảnh thành prompt.
                </p>
              </div>
            )}
            <p role="status" className="min-h-[1.25em] text-[12px] text-muted">
              {note}
            </p>
          </>
        )}
      </section>
    </div>
  )
}
