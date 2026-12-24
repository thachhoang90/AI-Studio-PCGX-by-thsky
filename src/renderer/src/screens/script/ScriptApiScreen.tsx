import { useEffect, useRef, useState } from 'react'
import type { TaskChoice } from '../../../../shared/ai'
import { SCRIPT_KINDS, SCRIPT_SYSTEM, buildEditPrompt, buildScriptPrompt, wordStats, type ScriptBrief } from '../../../../shared/script'
import { ModelPicker } from '../../components/ModelPicker'
import { scriptToDocx } from '../../lib/docx'
import { saveFile } from '../../lib/files'
import type { StreamHandle } from '../../lib/stream'
import { runStreamJob, useJob, useSessionState } from '../../store/jobs'
import { copyText } from '../../platform'
import { useInbox } from '../../store/inbox'
import { useScripts, type ScriptDoc } from '../../store/scripts'

type Busy = { kind: 'new' | 'edit'; text: string; handle: StreamHandle; docId?: string; instruction?: string } | null

const input = 'mt-1 w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[13px] text-ink placeholder:text-muted/70'
const label = 'text-[12px] font-semibold text-muted'

function timeLabel(ms: number): string {
  const d = new Date(ms)
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `${pad(d.getHours())}:${pad(d.getMinutes())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`
}

function BriefForm({ disabled, onWrite }: { disabled: boolean; onWrite: (brief: ScriptBrief) => void }): React.JSX.Element {
  const draft = useScripts((s) => s.draft)
  const setDraft = useScripts((s) => s.setDraft)
  const kind = SCRIPT_KINDS.find((k) => k.id === draft.kind) ?? SCRIPT_KINDS[0]!
  return (
    <form
      className="flex flex-col gap-2.5"
      onSubmit={(e) => {
        e.preventDefault()
        if (draft.topic.trim()) onWrite(draft)
      }}
    >
      <h2 className="text-[13px] font-semibold">Kịch bản mới</h2>
      <label className={label}>
        Loại video
        <select value={draft.kind} onChange={(e) => setDraft({ kind: e.target.value as ScriptBrief['kind'] })} className={input}>
          {SCRIPT_KINDS.map((k) => (
            <option key={k.id} value={k.id}>
              {k.label}
            </option>
          ))}
        </select>
      </label>
      <label className={label}>
        Chủ đề
        <textarea
          rows={3}
          value={draft.topic}
          onChange={(e) => setDraft({ topic: e.target.value })}
          placeholder="3 mẹo giữ ấm cho dân văn phòng mùa đông"
          className={input}
        />
      </label>
      <div className="flex gap-2">
        <label className={`${label} w-28`}>
          Độ dài ({kind.lengthUnit})
          <input value={draft.length} onChange={(e) => setDraft({ length: e.target.value })} placeholder={kind.defaultLength} className={input} />
        </label>
        <label className={`${label} flex-1`}>
          Người xem
          <input value={draft.audience} onChange={(e) => setDraft({ audience: e.target.value })} placeholder="25 đến 40 tuổi" className={input} />
        </label>
      </div>
      <label className={label}>
        Giọng văn
        <input value={draft.tone} onChange={(e) => setDraft({ tone: e.target.value })} placeholder="gần gũi, hơi hài hước" className={input} />
      </label>
      <label className={label}>
        Ghi chú thêm
        <textarea
          rows={2}
          value={draft.notes}
          onChange={(e) => setDraft({ notes: e.target.value })}
          placeholder="có một câu hỏi tương tác ở giữa video"
          className={input}
        />
      </label>
      <button
        type="submit"
        disabled={disabled || !draft.topic.trim()}
        className="rounded-lg bg-accent px-3 py-2 text-[13px] font-semibold text-on-accent hover:opacity-90 disabled:opacity-50"
      >
        Viết kịch bản
      </button>
    </form>
  )
}

function ScriptList({ disabled }: { disabled: boolean }): React.JSX.Element | null {
  const docs = useScripts((s) => s.docs)
  const activeId = useScripts((s) => s.activeId)
  const setActive = useScripts((s) => s.setActive)
  const remove = useScripts((s) => s.remove)
  if (docs.length === 0) return null
  return (
    <section className="flex flex-col gap-1.5">
      <h2 className="text-[13px] font-semibold">Kịch bản đã viết ({docs.length})</h2>
      <ul className="flex flex-col gap-1">
        {docs.map((d) => (
          <li
            key={d.id}
            className={`group flex items-center gap-2 rounded-lg border px-2.5 py-1.5 ${d.id === activeId ? 'border-accent bg-accent-soft' : 'border-line bg-surface'}`}
          >
            <button type="button" disabled={disabled} onClick={() => setActive(d.id)} className="min-w-0 flex-1 text-left disabled:opacity-60">
              <span className="block truncate text-[12px] font-semibold">{d.title}</span>
              <span className="block text-[11px] text-muted">
                {timeLabel(d.updatedAt)}, {d.versions.length} bản
              </span>
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                if (window.confirm(`Xóa kịch bản "${d.title}"?`)) remove(d.id)
              }}
              className="text-[11px] font-semibold text-muted opacity-0 group-hover:opacity-100 hover:text-danger"
            >
              Xóa
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Editor({ doc, locked }: { doc: ScriptDoc; locked: boolean }): React.JSX.Element {
  const editCurrent = useScripts((s) => s.editCurrent)
  const version = doc.versions[doc.current]!
  const [text, setText] = useState(version.text)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  // Đổi bản hay đổi kịch bản thì nạp lại chữ.
  useEffect(() => {
    clearTimeout(timer.current)
    setText(doc.versions[doc.current]!.text)
  }, [doc.id, doc.current, doc.versions.length])

  const change = (value: string): void => {
    setText(value)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => editCurrent(doc.id, value), 700)
  }

  return (
    <textarea
      aria-label="Nội dung kịch bản"
      value={text}
      readOnly={locked}
      onChange={(e) => change(e.target.value)}
      onBlur={() => {
        clearTimeout(timer.current)
        editCurrent(doc.id, text)
      }}
      className="min-h-0 w-full flex-1 resize-none rounded-lg border border-line bg-surface p-4 font-sans text-[14px] leading-relaxed text-ink"
    />
  )
}

export function ScriptApiScreen(): React.JSX.Element {
  const docs = useScripts((s) => s.docs)
  const activeId = useScripts((s) => s.activeId)
  const create = useScripts((s) => s.create)
  const addVersion = useScripts((s) => s.addVersion)
  const setCurrent = useScripts((s) => s.setCurrent)
  const setActive = useScripts((s) => s.setActive)
  const addInbox = useInbox((s) => s.addText)
  // Model, lời báo, yêu cầu sửa và việc đang viết giữ ngoài màn hình (bản 1.2.3): chuyển mục rồi quay lại vẫn còn.
  const [choice, setChoice] = useSessionState<TaskChoice | null>('kich-ban:model', null)
  const job = useJob('kich-ban')
  const busy: Busy = job?.handle
    ? { kind: job.meta['kind'] === 'edit' ? 'edit' : 'new', text: job.text, handle: job.handle, docId: job.meta['docId'], instruction: job.meta['instruction'] }
    : null
  const [error, setError] = useSessionState('kich-ban:loi', '')
  const [note, setNote] = useSessionState('kich-ban:bao', '')
  const [instruction, setInstruction] = useSessionState('kich-ban:sua', '')

  const doc = docs.find((d) => d.id === activeId) ?? null

  const target = { task: 'kich_ban' as const, ...(choice ? { conn: choice.conn, model: choice.model } : {}) }

  const run = async (
    kind: 'new' | 'edit',
    messages: { role: 'user' | 'assistant'; text: string }[],
    after: (text: string, model: string, stopped: boolean) => void,
    extra: Partial<NonNullable<Busy>> = {}
  ): Promise<void> => {
    setError('')
    setNote('')
    const meta: Record<string, string> = { kind }
    if (extra.docId) meta['docId'] = extra.docId
    if (extra.instruction) meta['instruction'] = extra.instruction
    const r = await runStreamJob('kich-ban', target, { system: SCRIPT_SYSTEM, messages }, meta)
    if (!r.ok) {
      setError(r.error)
      return
    }
    after(r.text, r.model, r.stopped)
    const secs = (r.ms / 1000).toFixed(0)
    setNote(
      r.stopped
        ? 'Đã dừng. Phần đã viết được giữ thành một bản.'
        : r.truncated
          ? `Xong sau ${secs} giây nhưng bị cắt vì chạm trần độ dài. Anh nhắn "viết tiếp phần còn lại" hoặc yêu cầu rút gọn.`
          : `Xong sau ${secs} giây, model ${r.model}.`
    )
  }

  const write = (brief: ScriptBrief): void => {
    const prompt = buildScriptPrompt(brief)
    void run('new', [{ role: 'user', text: prompt }], (text, model, stopped) => {
      if (text.trim()) create({ ...brief }, prompt, text, model, stopped ? 'Bản đầu (đã dừng)' : 'Bản đầu')
    })
  }

  const edit = (): void => {
    if (!doc || !instruction.trim()) return
    const current = doc.versions[doc.current]!
    const instr = instruction.trim()
    void run(
      'edit',
      [
        { role: 'user', text: doc.briefPrompt },
        { role: 'assistant', text: current.text },
        { role: 'user', text: buildEditPrompt(instr) }
      ],
      (text, model, stopped) => {
        if (text.trim()) {
          addVersion(doc.id, text, model, stopped ? `${instr} (đã dừng)` : instr)
          setInstruction('')
        }
      },
      { docId: doc.id, instruction: instr }
    )
  }

  const exportAs = async (kind: 'docx' | 'md'): Promise<void> => {
    if (!doc) return
    const text = doc.versions[doc.current]!.text
    const bytes = kind === 'docx' ? await scriptToDocx(text) : new TextEncoder().encode(text)
    const r = await saveFile(doc.title, kind, bytes)
    if (r.message) setNote(r.message)
  }

  const current = doc?.versions[doc.current]
  const stats = current ? wordStats(current.text) : null

  return (
    <div className="flex min-h-0 flex-1 gap-4">
      <aside className="flex w-72 shrink-0 flex-col gap-5 overflow-y-auto pr-1">
        <BriefForm disabled={busy !== null} onWrite={write} />
        <ScriptList disabled={busy !== null} />
      </aside>

      <section className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <ModelPicker task="kich_ban" value={choice} onChange={setChoice} />
          {doc && !busy ? (
            <button type="button" onClick={() => setActive(null)} className="ml-auto text-[12px] font-semibold text-muted hover:text-ink">
              Đóng kịch bản
            </button>
          ) : null}
        </div>

        {error ? (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-[13px] text-danger">
            {error}
          </p>
        ) : null}

        {busy ? (
          <div className="flex min-h-0 flex-1 flex-col gap-2">
            <div className="flex items-center gap-3 text-[12px] text-muted">
              <span aria-hidden="true" className="inline-block h-2 w-2 animate-pulse rounded-full bg-accent" />
              <span>{busy.kind === 'new' ? 'Đang viết kịch bản' : `Đang sửa: ${busy.instruction}`}</span>
              <span>{busy.text.length.toLocaleString('vi-VN')} ký tự</span>
              <button
                type="button"
                onClick={busy.handle.stop}
                className="ml-auto rounded-lg border border-line px-3 py-1 font-semibold text-ink hover:border-danger hover:text-danger"
              >
                Dừng
              </button>
            </div>
            <pre
              aria-live="polite"
              className="min-h-0 flex-1 overflow-y-auto whitespace-pre-wrap rounded-lg border border-line bg-surface p-4 font-sans text-[14px] leading-relaxed"
            >
              {busy.text || 'Đang chờ model trả lời...'}
            </pre>
          </div>
        ) : doc && current ? (
          <div className="flex min-h-0 flex-1 flex-col gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="mr-2 text-[14px] font-semibold">{doc.title}</h2>
              {doc.versions.map((v, i) => (
                <button
                  key={i}
                  type="button"
                  title={`${v.note}, ${v.model}, ${timeLabel(v.at)}`}
                  onClick={() => setCurrent(doc.id, i)}
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${i === doc.current ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line bg-surface text-muted hover:border-accent'}`}
                >
                  Bản {i + 1}
                </button>
              ))}
            </div>
            <p className="text-[12px] text-muted">
              Bản {doc.current + 1}: {current.note}. {current.model}. Khoảng {stats?.words} chữ, đọc mất khoảng{' '}
              {stats && stats.minutes < 1 ? `${Math.max(1, Math.round(stats.minutes * 60))} giây` : `${stats?.minutes} phút`}. Anh sửa thẳng trong khung, app tự
              lưu.
            </p>
            <Editor doc={doc} locked={false} />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void copyText(current.text)}
                className="rounded-lg border border-line px-3 py-1.5 text-[12px] font-semibold hover:border-accent"
              >
                Chép
              </button>
              <button
                type="button"
                onClick={() => void exportAs('docx')}
                className="rounded-lg border border-line px-3 py-1.5 text-[12px] font-semibold hover:border-accent"
              >
                Xuất .docx
              </button>
              <button
                type="button"
                onClick={() => void exportAs('md')}
                className="rounded-lg border border-line px-3 py-1.5 text-[12px] font-semibold hover:border-accent"
              >
                Xuất .md
              </button>
              <button
                type="button"
                onClick={() => {
                  const r = addInbox(current.text, 'kich-ban')
                  setNote(r.ok ? 'Đã đưa vào Hộp nhận.' : r.reason === 'duplicate' ? 'Bản này đã có trong Hộp nhận.' : 'Chưa đưa vào được.')
                }}
                className="rounded-lg border border-line px-3 py-1.5 text-[12px] font-semibold hover:border-accent"
              >
                Đưa vào Hộp nhận
              </button>
            </div>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                edit()
              }}
            >
              <input
                aria-label="Muốn sửa gì"
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                placeholder="Muốn sửa gì? Ví dụ: rút còn 45 giây, mở đầu bằng một câu hỏi"
                className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 py-2 text-[13px] placeholder:text-muted/70"
              />
              <button
                type="submit"
                disabled={!instruction.trim()}
                className="rounded-lg bg-accent px-4 py-2 text-[13px] font-semibold text-on-accent hover:opacity-90 disabled:opacity-50"
              >
                Sửa
              </button>
            </form>
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line p-8 text-center">
            <p className="text-[14px] font-semibold">Điền chủ đề ở cột trái rồi bấm Viết kịch bản</p>
            <p className="max-w-md text-[12px] leading-relaxed text-muted">
              Chữ hiện dần khi model viết. Xong thì anh sửa thẳng trong khung, hoặc gõ yêu cầu sửa bằng lời thường. Mỗi lần sửa là một bản mới, bấm Bản 1, Bản 2
              để quay lại.
            </p>
          </div>
        )}
        <p role="status" className="min-h-[1.25em] text-[12px] text-muted">
          {note}
        </p>
      </section>
    </div>
  )
}
