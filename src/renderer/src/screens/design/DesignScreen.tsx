import { useMemo } from 'react'
import type { TaskChoice } from '../../../../shared/ai'
import { DESIGN_KINDS, IDEAS_SYSTEM, REMAKE_SYSTEM, buildIdeasRequest, buildRemakeRequest, parseIdeas, type DesignKind } from '../../../../shared/analysis'
import { ASPECTS, TARGETS, parseStandardized, type Aspect } from '../../../../shared/promptTool'
import { CopyButton, Palette } from '../../components/CopyButton'
import { ModelPicker } from '../../components/ModelPicker'
import type { StreamHandle } from '../../lib/stream'
import { runStreamJobWithFallback, useJob, useSessionState, type Job } from '../../store/jobs'
import { AiProgress, WaitSelect } from '../../components/AiProgress'
import { TabCard } from '../../components/TabCard'
import { buildAttempts } from '../../lib/fallback'
import { usePrefs } from '../../store/prefs'
import { useDesign, type AnalysisResult, type DesignTab } from '../../store/design'
import { useImageGen, type RefImage } from '../../store/imageGen'
import { usePromptTool } from '../../store/promptTool'
import { ImagePanel } from '../image/ImagePanel'
import { AnalyzePanel } from './AnalyzePanel'
import { FontPanel, FontSwitch } from './FontPanel'
import { CodeDrawPanel } from './CodeDrawPanel'
import { drawFromAnalysis, drawFromIdea } from '../../../../shared/codeDraw'
import { useCodeDraw } from '../../store/codeDraw'
import { useFontRule } from '../../store/fonts'

const label = 'text-[12px] font-semibold text-muted'
const field = 'mt-1 w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[13px] font-normal text-ink placeholder:text-muted/70'
const chip = (on: boolean): string =>
  `rounded-full border px-2.5 py-1 text-[12px] font-medium ${on ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line bg-surface text-ink hover:border-accent'}`

/** Đưa prompt sang bảng Tạo ảnh của tab Thiết kế. Khổ ảnh lấy theo khổ đã chọn nếu bảng Tạo ảnh có khổ đó. */
function useSendToImage(): (prompt: string, refs: RefImage[], aspect?: string) => void {
  const setPrompt = useImageGen((s) => s.setPrompt)
  const setPending = useImageGen((s) => s.setPendingRefs)
  const setAspect = usePromptTool((s) => s.setInput)
  const setTab = useDesign((s) => s.setDesignTab)
  return (prompt, refs, aspect) => {
    setPrompt(prompt)
    setPending(refs)
    if (aspect && (ASPECTS as readonly string[]).includes(aspect)) setAspect({ aspect: aspect as Aspect })
    setTab('image')
  }
}

/** Việc gọi AI của tab Thiết kế, chạy ngầm theo key (bản 1.2.3): chuyển thẻ hay mục không làm dừng việc đang chạy. */
function useRun(key: string): {
  busy: { handle: StreamHandle; chars: number } | null
  job: Job | null
  run: (
    system: string,
    text: string,
    images: RefImage[],
    choice: TaskChoice | null
  ) => Promise<{ ok: true; text: string; model: string; truncated: boolean } | { ok: false; error: string } | null>
} {
  const job = useJob(key)
  const busy = job?.handle ? { handle: job.handle, chars: job.text.length } : null
  const run = async (system: string, text: string, images: RefImage[], choice: TaskChoice | null) => {
    const r = await runStreamJobWithFallback(
      key,
      buildAttempts('phan_tich', choice),
      { system, messages: [{ role: 'user' as const, text, ...(images.length ? { images: images.map((i) => i.image) } : {}) }] },
      usePrefs.getState().waitSec
    )
    const switched = r.switches.length ? ` ${r.switches.join(' ')}` : ''
    if (!r.ok) return { ok: false as const, error: r.error + switched }
    if (r.stopped) return null
    return { ok: true as const, text: r.text, model: r.model + (r.switches.length ? ' (model dự phòng)' : ''), truncated: r.truncated }
  }
  return { busy, job, run }
}

/** Bước 2 của Theo mẫu: nội dung mới, AI viết prompt tái hiện mẫu với nội dung đó. */
function RemakePanel({ a }: { a: AnalysisResult }): React.JSX.Element {
  const input = useDesign((s) => s.remakeInput)
  const setInput = useDesign((s) => s.setRemakeInput)
  const original = useDesign((s) => s.originals[a.id])
  const allRemakes = useDesign((s) => s.remakes)
  const remakes = useMemo(() => allRemakes.filter((r) => r.analysisId === a.id), [allRemakes, a.id])
  const addRemake = useDesign((s) => s.addRemake)
  const removeRemake = useDesign((s) => s.removeRemake)
  const send = useSendToImage()
  const { busy, job, run } = useRun(`tai-hien:${a.id}`)
  const [choice, setChoice] = useSessionState<TaskChoice | null>('thiet-ke:model', null)
  const [error, setError] = useSessionState(`tai-hien:${a.id}:loi`, '')

  const ref: RefImage[] = original ? [{ image: original, preview: a.thumb, label: 'Mẫu thiết kế' }] : []
  const drawJob = useCodeDraw((x) => x.job)
  const rule = useFontRule()

  const go = async (): Promise<void> => {
    setError('')
    const r = await run(REMAKE_SYSTEM, buildRemakeRequest(a, input, rule), ref, choice)
    if (!r) return
    if (!r.ok) return setError(r.error)
    const parsed = parseStandardized(r.text)
    if (!parsed) return setError('Model không trả về prompt. Anh thử lại hoặc chọn model khác.')
    addRemake({ ...parsed, model: r.model, analysisId: a.id, input: { ...input } })
  }

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-accent/40 bg-surface p-4">
      <h2 className="text-[14px] font-semibold">Bước 2: tái hiện mẫu với nội dung của anh</h2>
      <div className="grid gap-3 md:grid-cols-2">
        <label className={label}>
          Chủ đề, thương hiệu, sản phẩm mới
          <input value={input.subject} onChange={(e) => setInput({ subject: e.target.value })} placeholder="quán cà phê Mộc, khai trương" className={field} />
        </label>
        <label className={label}>
          Màu
          <input value={input.colors} onChange={(e) => setInput({ colors: e.target.value })} placeholder="giữ như mẫu, hoặc nâu và kem" className={field} />
        </label>
        <label className={`${label} md:col-span-2`}>
          Chữ trên thiết kế, mỗi dòng một khối {a.texts.length ? `(mẫu có: ${a.texts.slice(0, 4).join(' | ')})` : ''}
          <textarea
            rows={3}
            value={input.newText}
            onChange={(e) => setInput({ newText: e.target.value })}
            placeholder={'KHAI TRƯƠNG\nGiảm 30% tuần đầu'}
            className={field}
          />
        </label>
        <label className={`${label} md:col-span-2`}>
          Mong muốn khác
          <input value={input.notes} onChange={(e) => setInput({ notes: e.target.value })} placeholder="thêm hình ly cà phê bốc khói" className={field} />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex gap-1.5">
          <button type="button" onClick={() => setInput({ closeness: 'giong' })} className={chip(input.closeness === 'giong')}>
            Giống mẫu nhất có thể
          </button>
          <button type="button" onClick={() => setInput({ closeness: 'cam-hung' })} className={chip(input.closeness === 'cam-hung')}>
            Lấy cảm hứng
          </button>
        </div>
        <div className="flex gap-1.5">
          {ASPECTS.map((x) => (
            <button key={x} type="button" onClick={() => setInput({ aspect: x })} className={chip(input.aspect === x)}>
              {x}
            </button>
          ))}
        </div>
        <div className="flex gap-1.5">
          {TARGETS.map((t) => (
            <button key={t.id} type="button" onClick={() => setInput({ target: t.id })} className={chip(input.target === t.id)}>
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <ModelPicker task="phan_tich" value={choice} onChange={setChoice} />
        <WaitSelect />
        {busy ? (
          <button
            type="button"
            onClick={busy.handle.stop}
            className="rounded-lg border border-line px-3 py-1.5 text-[13px] font-semibold hover:border-danger hover:text-danger"
          >
            Dừng ({busy.chars} ký tự)
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void go()}
            className="rounded-lg bg-accent px-3 py-1.5 text-[13px] font-semibold text-on-accent hover:opacity-90"
          >
            Viết prompt tái hiện
          </button>
        )}
        <button
          type="button"
          disabled={!!drawJob}
          onClick={() => {
            const d = drawFromAnalysis(a, input)
            useDesign.getState().setDesignTab('ma')
            void useCodeDraw.getState().draw(d.brief, { context: d.context, images: original ? [original] : [], source: 'Theo mẫu' })
          }}
          title="AI dựng lại mẫu bằng mã SVG, chữ Việt đúng dấu và đúng font quy định"
          className="rounded-lg border border-line bg-surface px-3 py-1.5 text-[13px] font-semibold hover:border-accent disabled:opacity-50"
        >
          Vẽ bằng mã
        </button>
      </div>
      {!original ? (
        <p className="text-[12px] text-muted">
          Ảnh mẫu không còn trong phiên này (app đã mở lại), nên AI chỉ dựa vào phần phân tích. Muốn giống hơn, phân tích lại ảnh mẫu.
        </p>
      ) : null}
      {job ? <AiProgress job={job} title="AI đang viết prompt tái hiện" /> : null}
      {error ? <p className="rounded-lg bg-red-50 p-2.5 text-[13px] text-danger">{error}</p> : null}
      {remakes.map((r) => (
        <div key={r.id} className="flex flex-col gap-2 rounded-lg border border-line p-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[12px] text-muted">
              {r.input.subject || 'Nội dung mới'}, {r.model}
            </span>
            <div className="ml-auto flex gap-2">
              <CopyButton text={r.prompt}>Chép prompt</CopyButton>
              <button
                type="button"
                onClick={() => send(r.prompt, ref, r.input.aspect)}
                className="rounded-lg bg-accent px-3 py-1 text-[12px] font-semibold text-on-accent hover:opacity-90"
              >
                Tạo ảnh
              </button>
              <button type="button" onClick={() => removeRemake(r.id)} className="text-[12px] font-semibold text-muted hover:text-danger">
                Xóa
              </button>
            </div>
          </div>
          <TabCard
            title="Prompt tái hiện"
            memory="tai-hien:prompt"
            tabs={[
              { id: 'en', label: 'Tiếng Anh', copy: r.prompt, content: <p className="whitespace-pre-wrap text-[13px] leading-relaxed">{r.prompt}</p> },
              {
                id: 'vi',
                label: 'Bản dịch tiếng Việt',
                copy: r.promptVi,
                content: r.promptVi ? <p className="whitespace-pre-wrap text-[13px] leading-relaxed">{r.promptVi}</p> : null
              },
              {
                id: 'bien-the',
                label: 'Phương án khác',
                count: r.variants.length,
                content: r.variants.length ? (
                  <div className="flex flex-col gap-2">
                    {r.variants.map((v) => (
                      <div key={v.label} className="flex items-start gap-2 text-[12px]">
                        <span className="w-28 shrink-0 font-semibold text-accent">{v.label}</span>
                        <span className="min-w-0 flex-1 leading-relaxed">{v.prompt}</span>
                        <CopyButton text={v.prompt} />
                        <button
                          type="button"
                          onClick={() => send(v.prompt, ref, r.input.aspect)}
                          className="shrink-0 font-semibold text-accent hover:underline"
                        >
                          Tạo ảnh
                        </button>
                      </div>
                    ))}
                  </div>
                ) : null
              }
            ]}
          />
          {r.notes ? <p className="text-[12px] text-muted">Ghi chú của AI: {r.notes}</p> : null}
        </div>
      ))}
    </section>
  )
}

/** Gợi ý ý tưởng thiết kế kèm prompt. */
function IdeasPanel(): React.JSX.Element {
  const brief = useDesign((s) => s.brief)
  const setBrief = useDesign((s) => s.setBrief)
  const sets = useDesign((s) => s.ideaSets)
  const addIdeas = useDesign((s) => s.addIdeas)
  const removeIdeas = useDesign((s) => s.removeIdeas)
  const send = useSendToImage()
  const { busy, job, run } = useRun('y-tuong')
  const drawJob = useCodeDraw((x) => x.job)
  const [choice, setChoice] = useSessionState<TaskChoice | null>('thiet-ke:model', null)
  const [error, setError] = useSessionState('y-tuong:loi', '')
  const rule = useFontRule()

  const go = async (): Promise<void> => {
    if (!brief.topic.trim()) return
    setError('')
    const r = await run(IDEAS_SYSTEM, buildIdeasRequest(brief, rule), [], choice)
    if (!r) return
    if (!r.ok) return setError(r.error)
    const ideas = parseIdeas(r.text)
    if (!ideas.length) return setError('Model không trả về ý tưởng nào đúng khuôn. Anh thử lại hoặc chọn model khác.')
    addIdeas({ model: r.model, brief: { ...brief }, ideas })
  }

  const pickKind = (id: DesignKind): void => {
    const k = DESIGN_KINDS.find((x) => x.id === id)
    setBrief({ kind: id, ...(k ? { aspect: k.aspect } : {}) })
  }

  return (
    <div className="flex min-h-0 flex-1 gap-4">
      <aside className="flex w-80 shrink-0 flex-col gap-3 overflow-y-auto pr-1">
        <h2 className="text-[13px] font-semibold">Gợi ý ý tưởng thiết kế</h2>
        <div>
          <p className={label}>Loại thiết kế</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {DESIGN_KINDS.map((k) => (
              <button key={k.id} type="button" onClick={() => pickKind(k.id)} className={chip(brief.kind === k.id)}>
                {k.label}
              </button>
            ))}
          </div>
        </div>
        <label className={label}>
          Chủ đề
          <textarea
            rows={3}
            value={brief.topic}
            onChange={(e) => setBrief({ topic: e.target.value })}
            placeholder="5 món ăn sáng Hà Nội dưới 30 nghìn"
            className={field}
          />
        </label>
        <label className={label}>
          Chữ muốn có trên thiết kế
          <input value={brief.text} onChange={(e) => setBrief({ text: e.target.value })} placeholder="ĂN SÁNG 30K" className={field} />
        </label>
        <label className={label}>
          Phong cách
          <input value={brief.style} onChange={(e) => setBrief({ style: e.target.value })} placeholder="tươi sáng, gần gũi, ảnh thật" className={field} />
        </label>
        <div className="flex gap-2">
          <label className={`${label} flex-1`}>
            Màu
            <input value={brief.colors} onChange={(e) => setBrief({ colors: e.target.value })} placeholder="vàng, đỏ" className={field} />
          </label>
          <label className={`${label} w-24`}>
            Số ý tưởng
            <input
              type="number"
              min={1}
              max={6}
              value={brief.count}
              onChange={(e) => setBrief({ count: Math.max(1, Math.min(6, Number(e.target.value) || 1)) })}
              className={field}
            />
          </label>
        </div>
        <label className={label}>
          Người xem
          <input value={brief.audience} onChange={(e) => setBrief({ audience: e.target.value })} placeholder="người đi làm 25 đến 40 tuổi" className={field} />
        </label>
        <div>
          <p className={label}>Khổ ảnh</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {ASPECTS.map((x) => (
              <button key={x} type="button" onClick={() => setBrief({ aspect: x })} className={chip(brief.aspect === x)}>
                {x}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className={label}>Prompt viết cho</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {TARGETS.map((t) => (
              <button key={t.id} type="button" onClick={() => setBrief({ target: t.id })} className={chip(brief.target === t.id)}>
                {t.label}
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
            disabled={!brief.topic.trim()}
            onClick={() => void go()}
            className="rounded-lg bg-accent px-3 py-2 text-[13px] font-semibold text-on-accent hover:opacity-90 disabled:opacity-50"
          >
            Gợi ý ý tưởng
          </button>
        )}
      </aside>
      <section className="flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto pr-1">
        {error ? <p className="rounded-lg bg-red-50 p-3 text-[13px] text-danger">{error}</p> : null}
        {job ? <AiProgress job={job} title="AI đang nghĩ ý tưởng" /> : null}
        {!sets.length && !busy ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line p-8 text-center">
            <p className="text-[14px] font-semibold">Chọn loại thiết kế, gõ chủ đề rồi bấm Gợi ý ý tưởng</p>
            <p className="max-w-md text-[12px] text-muted">Mỗi ý tưởng có bố cục, bảng màu, kiểu chữ và prompt; bấm Tạo ảnh để dựng bằng Gemini.</p>
          </div>
        ) : null}
        {sets.map((set) => (
          <section key={set.id} className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-[13px] font-semibold">
                {DESIGN_KINDS.find((k) => k.id === set.brief.kind)?.label}: {set.brief.topic}
              </h2>
              <span className="text-[11px] text-muted">{set.model}</span>
              <button type="button" onClick={() => removeIdeas(set.id)} className="ml-auto text-[12px] font-semibold text-muted hover:text-danger">
                Xóa
              </button>
            </div>
            <div className="grid gap-3 lg:grid-cols-2">
              {set.ideas.map((idea, i) => (
                <article key={i} className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-3 text-[13px]">
                  <h3 className="font-semibold">
                    {i + 1}. {idea.title}
                  </h3>
                  <TabCard
                    title="Chi tiết"
                    memory="y-tuong:the"
                    tabs={[
                      { id: 'y', label: 'Ý tưởng', copy: idea.concept, content: idea.concept ? <p className="leading-relaxed">{idea.concept}</p> : null },
                      { id: 'bo-cuc', label: 'Bố cục', copy: idea.layout, content: idea.layout ? <p className="leading-relaxed">{idea.layout}</p> : null },
                      {
                        id: 'chu',
                        label: 'Chữ và font',
                        copy: [idea.text.join('\n'), idea.fonts].filter(Boolean).join('\n\n'),
                        content:
                          idea.text.length || idea.fonts ? (
                            <div className="flex flex-col gap-1.5 leading-relaxed">
                              {idea.text.length ? <p className="whitespace-pre-wrap font-semibold">{idea.text.join('\n')}</p> : null}
                              {idea.fonts ? <p className="text-[12px] text-muted">{idea.fonts}</p> : null}
                            </div>
                          ) : null
                      },
                      {
                        id: 'mau',
                        label: 'Màu',
                        count: idea.palette.length,
                        copy: idea.palette.join(', '),
                        content: idea.palette.length ? <Palette colors={idea.palette} /> : null
                      },
                      {
                        id: 'en',
                        label: 'Prompt',
                        copy: idea.prompt,
                        content: <p className="whitespace-pre-wrap text-[12px] leading-relaxed">{idea.prompt}</p>
                      },
                      {
                        id: 'vi',
                        label: 'Bản dịch',
                        copy: idea.promptVi,
                        content: idea.promptVi ? <p className="whitespace-pre-wrap text-[12px] leading-relaxed">{idea.promptVi}</p> : null
                      }
                    ]}
                  />
                  <div className="mt-auto flex gap-2">
                    <CopyButton text={idea.prompt}>Chép prompt</CopyButton>
                    <button
                      type="button"
                      onClick={() => send(idea.prompt, [], set.brief.aspect)}
                      className="rounded-lg bg-accent px-3 py-1 text-[12px] font-semibold text-on-accent hover:opacity-90"
                    >
                      Tạo ảnh
                    </button>
                    <button
                      type="button"
                      disabled={!!drawJob}
                      onClick={() => {
                        const d = drawFromIdea(idea, set.brief.kind, set.brief.aspect, set.brief.topic)
                        useDesign.getState().setDesignTab('ma')
                        void useCodeDraw.getState().draw(d.brief, { context: d.context, source: 'Từ ý tưởng' })
                      }}
                      className="rounded-lg border border-line px-3 py-1 text-[12px] font-semibold hover:border-accent disabled:opacity-50"
                    >
                      Vẽ bằng mã
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        ))}
      </section>
    </div>
  )
}

/** Tab Thiết kế, chế độ API: Theo mẫu, Gợi ý ý tưởng, Tạo ảnh. */
export function DesignScreen(): React.JSX.Element {
  const tab = useDesign((s) => s.designTab)
  const setTab = useDesign((s) => s.setDesignTab)
  const send = useSendToImage()
  const tabs: [DesignTab, string][] = [
    ['mau', 'Theo mẫu có sẵn'],
    ['y-tuong', 'Gợi ý ý tưởng'],
    ['ma', 'Vẽ bằng mã'],
    ['image', 'Tạo ảnh'],
    ['font', 'Font chữ quy định']
  ]
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Cách thiết kế" className="flex self-start rounded-lg border border-line bg-surface p-0.5">
          {tabs.map(([id, text]) => (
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
        <FontSwitch />
      </div>
      {tab === 'mau' ? (
        <AnalyzePanel mode="thiet-ke" onMakeImage={(p, refs) => send(p, refs)}>
          {(a) => <RemakePanel a={a} />}
        </AnalyzePanel>
      ) : tab === 'y-tuong' ? (
        <IdeasPanel />
      ) : tab === 'font' ? (
        <FontPanel />
      ) : tab === 'ma' ? (
        <CodeDrawPanel />
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <ImagePanel design />
        </div>
      )}
    </div>
  )
}
