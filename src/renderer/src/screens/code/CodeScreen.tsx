import { strToU8, zipSync } from 'fflate'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { TaskChoice } from '../../../../shared/ai'
import {
  CODE_SYSTEM,
  buildCodeMessages,
  compactAssistant,
  filesInProgress,
  looksLikeSecret,
  parseAgentReply,
  sayInProgress,
  type CodeFile,
  type CodeTurn
} from '../../../../shared/codeAgent'
import type { CodeChange, CodeProject } from '../../../../shared/codeProject'
import { ModelPicker } from '../../components/ModelPicker'
import { saveFile } from '../../lib/files'
import type { StreamHandle, StreamOutcome } from '../../lib/stream'
import { runStreamJob, useJob, useSessionState } from '../../store/jobs'
import { codeApi } from '../../platform'
import { useCodeUi } from '../../store/code'
import { AssistantTurn } from './AssistantTurn'
import { ProjectPanel, type LastChange } from './ProjectPanel'

type Busy = { text: string; handle: StreamHandle; request: string }

const EXAMPLES = [
  'Làm trang đếm ngược tới ngày ra mắt video, có ảnh nền và nút chia sẻ',
  'Làm công cụ tính chi phí sản xuất video theo số cảnh',
  'Làm trang danh sách việc cần làm, lưu trên trình duyệt'
]

function shortName(text: string): string {
  const t = text.replace(/\s+/g, ' ').trim()
  return t.length > 40 ? `${t.slice(0, 40).replace(/\s+\S*$/, '')}...` : t || 'Dự án mới'
}

function ProjectList({
  projects,
  activeId,
  disabled,
  onOpen,
  onCreate,
  onRemove
}: {
  projects: CodeProject[]
  activeId: string | null
  disabled: boolean
  onOpen: (id: string | null) => void
  onCreate: (name: string) => void
  onRemove: (p: CodeProject) => void
}): React.JSX.Element {
  const [name, setName] = useState('')
  return (
    <aside className="flex w-56 shrink-0 flex-col gap-3 overflow-y-auto pr-1">
      <button
        type="button"
        disabled={disabled}
        onClick={() => onOpen(null)}
        className="rounded-lg bg-accent px-3 py-2 text-[13px] font-semibold text-on-accent hover:opacity-90 disabled:opacity-50"
      >
        Dự án mới
      </button>
      <form
        className="flex gap-1.5"
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim()) {
            onCreate(name.trim())
            setName('')
          }
        }}
      >
        <input
          aria-label="Tên dự án mới"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="hoặc đặt tên trước"
          className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-2 py-1 text-[12px] placeholder:text-muted/70"
        />
        <button
          type="submit"
          disabled={disabled || !name.trim()}
          className="rounded-lg border border-line px-2 text-[12px] font-semibold hover:border-accent disabled:opacity-50"
        >
          Tạo
        </button>
      </form>
      <h2 className="text-[12px] font-semibold text-muted">Dự án của anh ({projects.length})</h2>
      <ul className="flex flex-col gap-1">
        {projects.map((p) => (
          <li
            key={p.id}
            className={`group flex items-center gap-1 rounded-lg border px-2 py-1.5 ${p.id === activeId ? 'border-accent bg-accent-soft' : 'border-line bg-surface'}`}
          >
            <button type="button" disabled={disabled} onClick={() => onOpen(p.id)} className="min-w-0 flex-1 text-left disabled:opacity-60">
              <span className="block truncate text-[12px] font-semibold">{p.name}</span>
              <span className="block text-[11px] text-muted">{p.fileCount} file</span>
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onRemove(p)}
              className="text-[11px] font-semibold text-muted opacity-0 group-hover:opacity-100 hover:text-danger"
            >
              Xóa
            </button>
          </li>
        ))}
      </ul>
    </aside>
  )
}

export function CodeScreen(): React.JSX.Element {
  const api = codeApi()
  const activeId = useCodeUi((s) => s.activeId)
  const setActive = useCodeUi((s) => s.setActive)
  const [projects, setProjects] = useState<CodeProject[]>([])
  const [files, setFiles] = useState<CodeFile[]>([])
  const [turns, setTurns] = useState<CodeTurn[]>([])
  const [undoCount, setUndoCount] = useState(0)
  // Việc đang chạy, model, lời báo và ô gõ giữ ngoài màn hình (bản 1.2.3): chuyển mục rồi quay lại vẫn còn,
  // AI viết xong thì file và cuộc trò chuyện vẫn được ghi.
  const [choice, setChoice] = useSessionState<TaskChoice | null>('code:model', null)
  const job = useJob('code')
  const busy: Busy | null = job?.handle ? { text: job.text, handle: job.handle, request: job.meta['request'] ?? '' } : null
  const [error, setError] = useSessionState('code:loi', '')
  const [note, setNote] = useSessionState('code:bao', '')
  const [input, setInput] = useSessionState('code:o-go', '')
  // Sau khi AI trả lời, app còn ghi file và cuộc trò chuyện; quay lại giữa chừng thì đợi ghi xong mới nạp lại.
  const [saving, setSaving] = useSessionState('code:dang-ghi', false)
  const ownJob = useRef(false)
  const [change, setChange] = useState<LastChange | null>(null)
  const [pageError, setPageError] = useState('')
  const [unfinished, setUnfinished] = useState<string[]>([])
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const chatEnd = useRef<HTMLDivElement>(null)

  const active = projects.find((p) => p.id === activeId) ?? null

  const refreshList = useCallback(async (): Promise<CodeProject[]> => {
    if (!api) return []
    const list = await api.list()
    setProjects(list)
    return list
  }, [api])

  const loadProject = useCallback(
    async (id: string | null): Promise<void> => {
      setChange(null)
      setPageError('')
      setUnfinished([])
      setError('')
      setNote('')
      if (!api || !id) {
        setFiles([])
        setTurns([])
        setUndoCount(0)
        return
      }
      const [f, t, u] = await Promise.all([api.readAll(id), api.loadChat(id), api.undoCount(id)])
      setFiles(f)
      setTurns(t)
      setUndoCount(u)
    },
    [api]
  )

  useEffect(() => {
    void refreshList().then((list) => {
      if (activeId && !list.some((p) => p.id === activeId)) setActive(null)
    })
    // Chỉ nạp danh sách khi mở màn hình.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    void loadProject(activeId)
  }, [activeId, loadProject])

  // Quay lại khi AI đang viết: lúc xong thì nạp lại file và cuộc trò chuyện đã ghi.
  const working = busy !== null || saving
  const wasWorking = useRef(working)
  useEffect(() => {
    if (wasWorking.current && !working && !ownJob.current) void loadProject(activeId).then(() => void refreshList())
    wasWorking.current = working
  }, [working, activeId, loadProject, refreshList])

  // File đổi thì lỗi cũ của trang không còn đúng.
  useEffect(() => setPageError(''), [files])

  useEffect(() => {
    chatEnd.current?.scrollIntoView({ block: 'end' })
  }, [turns.length, busy?.text.length])

  if (!api) {
    return <p className="m-auto max-w-md text-center text-[13px] text-muted">Trợ lý code cần nơi lưu dự án. Bản web sẽ có ở giai đoạn 5.</p>
  }

  const persistChat = async (id: string, list: CodeTurn[]): Promise<void> => {
    const r = await api.saveChat(id, list)
    if (!r.ok) setError(`Chưa lưu được cuộc trò chuyện: ${r.error}`)
  }

  const send = async (raw: string): Promise<void> => {
    const text = raw.trim()
    if (!text || busy) return
    setError('')
    setNote('')
    setPageError('')
    setUnfinished([])
    let projectId = activeId
    if (!projectId) {
      const c = await api.create(shortName(text))
      if (!c.ok) {
        setError(c.error)
        return
      }
      projectId = c.project.id
      setActive(projectId)
      await refreshList()
    }
    const id = projectId
    const userTurn: CodeTurn = { role: 'user', text, at: Date.now() }
    const history = id === activeId ? turns : []
    const currentFiles = id === activeId ? files : []
    const withUser = [...history, userTurn]
    setTurns(withUser)
    setInput('')
    const messages = buildCodeMessages(history, currentFiles, text)
    const target = { task: 'code' as const, ...(choice ? { conn: choice.conn, model: choice.model } : {}) }
    ownJob.current = true
    setSaving(true)
    try {
      await finishSend(
        id,
        text,
        withUser,
        currentFiles,
        await runStreamJob('code', target, { system: CODE_SYSTEM, messages }, { request: text, projectId: id })
      )
    } finally {
      setSaving(false)
      ownJob.current = false
    }
  }

  const finishSend = async (id: string, text: string, withUser: CodeTurn[], currentFiles: CodeFile[], r: StreamOutcome): Promise<void> => {
    if (!r.ok) {
      setError(r.error)
      await persistChat(id, withUser)
      return
    }
    if (r.stopped) {
      const stoppedTurn: CodeTurn = {
        role: 'assistant',
        text: compactAssistant(r.text),
        at: Date.now(),
        note: 'Anh đã dừng giữa chừng nên app chưa ghi file nào.'
      }
      const list = [...withUser, stoppedTurn]
      setTurns(list)
      await persistChat(id, list)
      return
    }
    const reply = parseAgentReply(r.text)
    const existing = new Set(currentFiles.map((f) => f.path))
    const changes: CodeChange[] = [
      ...reply.files.map((f) => ({ path: f.path, content: f.content })),
      ...reply.deletes.filter((p) => existing.has(p)).map((p) => ({ path: p, content: null }))
    ]
    const notes: string[] = []
    if (changes.length) {
      const applied = await api.apply(id, changes, text.slice(0, 120))
      if (applied.ok) {
        const after: Record<string, string | null> = {}
        for (const c of changes) after[c.path] = c.content
        setChange({ note: text.slice(0, 120), before: applied.before, after })
        setUndoCount(applied.undo)
        const written = reply.files.map((f) => f.path)
        const removed = changes.filter((c) => c.content === null).map((c) => c.path)
        notes.push(
          `Đã ghi ${written.length} file${written.length ? `: ${written.join(', ')}` : ''}.${removed.length ? ` Đã xóa: ${removed.join(', ')}.` : ''} Bấm Hoàn tác nếu muốn quay lại.`
        )
        const secret = reply.files.filter((f) => looksLikeSecret(f.content)).map((f) => f.path)
        if (secret.length) notes.push(`Cảnh báo: ${secret.join(', ')} có chuỗi giống khóa API. Đừng chia sẻ dự án này cho người khác khi chưa xóa chuỗi đó.`)
      } else notes.push(`Chưa ghi được file: ${applied.error}`)
    }
    if (reply.incomplete.length) {
      notes.push(`File ${reply.incomplete.join(', ')} bị cắt giữa chừng vì câu trả lời quá dài nên app chưa ghi. Bấm Làm tiếp để AI viết nốt.`)
      setUnfinished(reply.incomplete)
    } else if (r.truncated) notes.push('Câu trả lời bị cắt vì quá dài. Anh nhắn "viết tiếp" để AI làm nốt.')
    if (reply.rejected.length) notes.push(`Bỏ qua file có tên hoặc đuôi không dùng được: ${reply.rejected.join(', ')}.`)
    const assistantTurn: CodeTurn = { role: 'assistant', text: compactAssistant(r.text), at: Date.now(), ...(notes.length ? { note: notes.join('\n') } : {}) }
    const list = [...withUser, assistantTurn]
    setTurns(list)
    await persistChat(id, list)
    setFiles(await api.readAll(id))
    setNote(`Model ${r.model}, ${(r.ms / 1000).toFixed(0)} giây.`)
    void refreshList()
  }

  const undo = async (): Promise<void> => {
    if (!activeId) return
    const r = await api.undo(activeId)
    if (!r.ok) {
      setError(r.error)
      return
    }
    setUndoCount(r.undo)
    setChange(null)
    setFiles(await api.readAll(activeId))
    setNote(`Đã hoàn tác lần sửa "${r.note}". Các file đã về như trước lần đó.`)
    void refreshList()
  }

  const exportZip = async (): Promise<void> => {
    if (!active) return
    const all = await api.readAll(active.id)
    const data: Record<string, Uint8Array> = {}
    for (const f of all) data[f.path] = strToU8(f.content)
    const r = await saveFile(active.name, 'zip', zipSync(data, { level: 6 }))
    if (r.message) setNote(r.message)
  }

  const removeProject = async (p: CodeProject): Promise<void> => {
    if (!window.confirm(`Xóa dự án "${p.name}" cùng toàn bộ file của nó? Không hoàn tác được.`)) return
    const r = await api.remove(p.id)
    if (!r.ok) setError(r.error)
    if (p.id === activeId) setActive(null)
    await refreshList()
  }

  const createNamed = async (name: string): Promise<void> => {
    const c = await api.create(name)
    if (!c.ok) {
      setError(c.error)
      return
    }
    await refreshList()
    setActive(c.project.id)
  }

  const focusInput = (prefill: string): void => {
    setInput(prefill)
    setTimeout(() => inputRef.current?.focus(), 0)
  }

  const lastAssistant = turns.length - 1
  const writing = busy ? filesInProgress(busy.text) : []

  return (
    <div className="flex min-h-0 flex-1 gap-4">
      <ProjectList
        projects={projects}
        activeId={activeId}
        disabled={busy !== null}
        onOpen={setActive}
        onCreate={(n) => void createNamed(n)}
        onRemove={(p) => void removeProject(p)}
      />

      <section className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="truncate text-[14px] font-semibold">{active ? active.name : 'Dự án mới'}</h2>
          <div className="ml-auto">
            <ModelPicker task="code" value={choice} onChange={setChoice} />
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto pr-1">
          <div className="flex flex-col gap-3">
            {turns.length === 0 && !busy ? (
              <div className="flex flex-col gap-2 rounded-xl border border-dashed border-line p-5 text-[13px]">
                <p className="font-semibold">Anh muốn làm gì? Cứ nói bằng lời thường, AI sẽ hỏi lại nếu cần rồi tự viết code.</p>
                <p className="text-muted">Ví dụ, bấm để dùng:</p>
                {EXAMPLES.map((e) => (
                  <button
                    key={e}
                    type="button"
                    onClick={() => focusInput(e)}
                    className="self-start rounded-lg border border-line bg-surface px-3 py-1.5 text-left hover:border-accent"
                  >
                    {e}
                  </button>
                ))}
              </div>
            ) : null}
            {turns.map((t, i) =>
              t.role === 'user' ? (
                <p key={i} className="max-w-[85%] self-end whitespace-pre-wrap rounded-xl bg-accent-soft px-3 py-2 text-[13px]">
                  {t.text}
                </p>
              ) : (
                <AssistantTurn key={i} turn={t} last={i === lastAssistant && !busy} onSend={(x) => void send(x)} onFocusInput={focusInput} />
              )
            )}
            {busy ? (
              <div className="flex flex-col gap-1.5 rounded-xl border border-line bg-surface p-3 text-[13px]">
                <div className="flex items-center gap-2 text-[12px] text-muted">
                  <span aria-hidden="true" className="inline-block h-2 w-2 animate-pulse rounded-full bg-accent" />
                  <span>{writing.length ? `Đang viết ${writing[writing.length - 1]} (${writing.length} file)` : 'AI đang suy nghĩ'}</span>
                  <span>{busy.text.length.toLocaleString('vi-VN')} ký tự</span>
                  <button
                    type="button"
                    onClick={busy.handle.stop}
                    className="ml-auto rounded-lg border border-line px-3 py-0.5 font-semibold text-ink hover:border-danger hover:text-danger"
                  >
                    Dừng
                  </button>
                </div>
                {sayInProgress(busy.text) ? <p className="whitespace-pre-wrap">{sayInProgress(busy.text)}</p> : null}
              </div>
            ) : null}
            <div ref={chatEnd} />
          </div>
        </div>
        {error ? (
          <p role="alert" className="rounded-lg bg-red-50 p-2.5 text-[13px] text-danger">
            {error}
          </p>
        ) : null}
        {pageError && !busy ? (
          <div className="flex items-center gap-2 rounded-lg bg-amber-50 p-2.5 text-[12px] text-amber-900">
            <span className="min-w-0 flex-1 truncate">Trang đang báo lỗi: {pageError}</span>
            <button
              type="button"
              onClick={() => void send(`Trang xem trước đang báo lỗi: "${pageError}". Hãy tìm nguyên nhân và sửa giúp tôi.`)}
              className="rounded-lg border border-amber-300 px-2.5 py-1 font-semibold hover:bg-amber-100"
            >
              Nhờ AI sửa lỗi
            </button>
          </div>
        ) : null}
        {unfinished.length && !busy ? (
          <button
            type="button"
            onClick={() =>
              void send(`Viết tiếp: viết lại đầy đủ các file chưa xong (${unfinished.join(', ')}). Nếu file dài thì tách thành nhiều file nhỏ hơn.`)
            }
            className="self-start rounded-lg border border-accent px-3 py-1.5 text-[12px] font-semibold text-accent-ink hover:bg-accent-soft"
          >
            Làm tiếp
          </button>
        ) : null}
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            void send(input)
          }}
        >
          <textarea
            ref={inputRef}
            aria-label="Nhắn cho trợ lý code"
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                void send(input)
              }
            }}
            placeholder={active ? 'Muốn sửa gì? Ví dụ: đổi màu nền sang xanh nhạt, thêm nút in' : 'Mô tả thứ anh muốn làm'}
            className="min-w-0 flex-1 resize-none rounded-lg border border-line bg-surface px-3 py-2 text-[13px] placeholder:text-muted/70"
          />
          <button
            type="submit"
            disabled={busy !== null || !input.trim()}
            className="rounded-lg bg-accent px-4 text-[13px] font-semibold text-on-accent hover:opacity-90 disabled:opacity-50"
          >
            Gửi
          </button>
        </form>
        <p className="text-[11px] text-muted">Enter để gửi, Shift+Enter để xuống dòng. {note}</p>
      </section>

      <section className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2 text-[12px]">
          <button
            type="button"
            disabled={!active || undoCount === 0 || busy !== null}
            onClick={() => void undo()}
            className="rounded-lg border border-line px-3 py-1 font-semibold hover:border-accent disabled:opacity-50"
          >
            Hoàn tác{undoCount ? ` (${undoCount})` : ''}
          </button>
          <button
            type="button"
            disabled={!active || files.length === 0}
            onClick={() => void exportZip()}
            className="rounded-lg border border-line px-3 py-1 font-semibold hover:border-accent disabled:opacity-50"
          >
            Tải .zip
          </button>
          {api.reveal ? (
            <button
              type="button"
              disabled={!active}
              onClick={() => active && void api.reveal?.(active.id)}
              className="rounded-lg border border-line px-3 py-1 font-semibold hover:border-accent disabled:opacity-50"
            >
              Mở thư mục
            </button>
          ) : null}
        </div>
        <ProjectPanel files={files} change={change} onError={setPageError} />
      </section>
    </div>
  )
}
