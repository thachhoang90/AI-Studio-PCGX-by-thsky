import { useEffect, useMemo, useState } from 'react'
import {
  MEMORY_SYSTEM,
  NOVEL_SYSTEM,
  applyMemory,
  buildChapterRequest,
  buildMemoryRequest,
  countWords,
  newPartId,
  novelMeta,
  novelTitle,
  novelToMarkdown,
  parseMemory,
  type Novel,
  type NovelBible,
  type NovelCharacter
} from '../../../../shared/novel'
import { ModelPicker } from '../../components/ModelPicker'
import { novelToDocx } from '../../lib/docx'
import { saveFile } from '../../lib/files'
import { copyText } from '../../platform'
import { jobLabel, useNovel, type NovelView } from '../../store/novel'

// Tab Viết tiểu thuyết, chế độ API (bản 1.2.2).

const label = 'text-[12px] font-semibold text-muted'
const field = 'mt-1 w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[13px] font-normal text-ink placeholder:text-muted/70'
const btn = 'rounded-lg border border-line bg-surface px-3 py-1.5 text-[12px] font-semibold hover:border-accent disabled:opacity-50'
const primary = 'rounded-lg bg-accent px-3 py-1.5 text-[13px] font-semibold text-on-accent hover:opacity-90 disabled:opacity-50'

function Messages(): React.JSX.Element | null {
  const error = useNovel((s) => s.error)
  const note = useNovel((s) => s.note)
  const saveError = useNovel((s) => s.saveError)
  if (!error && !note && !saveError) return null
  return (
    <div role="status" className="flex flex-col gap-1 text-[12px]">
      {saveError ? <p className="font-semibold text-danger">Chưa lưu được truyện: {saveError}</p> : null}
      {error ? <p className="font-semibold text-danger">{error}</p> : null}
      {note ? <p className="text-muted">{note}</p> : null}
    </div>
  )
}

function JobBar(): React.JSX.Element | null {
  const job = useNovel((s) => s.job)
  const stop = useNovel((s) => s.stop)
  if (!job) return null
  return (
    <div className="flex items-center gap-3 rounded-lg border border-accent/40 bg-accent-soft px-3 py-1.5 text-[12px] text-accent-ink">
      <span className="font-semibold">{jobLabel(job)}</span>
      <button
        type="button"
        onClick={stop}
        className="ml-auto rounded-md border border-line bg-surface px-2 py-0.5 font-semibold text-ink hover:border-danger hover:text-danger"
      >
        Dừng
      </button>
    </div>
  )
}

function Field({ k, title, placeholder, rows = 2 }: { k: keyof NovelBible; title: string; placeholder: string; rows?: number }): React.JSX.Element {
  const value = useNovel((s) => String(s.current?.bible[k] ?? ''))
  const mutate = useNovel((s) => s.mutate)
  return (
    <label className={label}>
      {title}
      <textarea
        rows={rows}
        value={value}
        placeholder={placeholder}
        onChange={(e) => mutate((n) => ({ ...n, bible: { ...n.bible, [k]: e.target.value } }))}
        className={field}
      />
    </label>
  )
}

function BibleView(): React.JSX.Element {
  const words = useNovel((s) => s.current?.bible.chapterWords ?? 2500)
  const mutate = useNovel((s) => s.mutate)
  const runBible = useNovel((s) => s.runBible)
  const busy = useNovel((s) => !!s.job)
  const [idea, setIdea] = useState('')
  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-2 rounded-xl border border-accent/40 bg-surface p-4">
        <h2 className="text-[14px] font-semibold">Dựng kinh thư bằng AI</h2>
        <p className="text-[12px] text-muted">
          Gõ ý tưởng vài câu. AI đề xuất tiền đề, thế giới, luật không được phá, nhân vật và các hồi; ô nào anh đã viết thì giữ nguyên. Kinh thư được gửi kèm
          mỗi lần viết chương, nên viết càng rõ truyện càng liền mạch.
        </p>
        <textarea
          rows={3}
          value={idea}
          onChange={(e) => setIdea(e.target.value)}
          placeholder="Cô chủ hiệu sách cũ ở phố cổ nhận những lá thư không tên..."
          className={field}
        />
        <button
          type="button"
          disabled={busy || (!idea.trim() && !useNovel.getState().current?.bible.premise.trim())}
          onClick={() => void runBible(idea)}
          className={`${primary} self-start`}
        >
          Dựng kinh thư
        </button>
      </section>
      <div className="grid gap-3 md:grid-cols-2">
        <Field k="title" title="Tên truyện" placeholder="Phố mưa" rows={1} />
        <Field k="genre" title="Thể loại" placeholder="lãng mạn, bí ẩn nhẹ" rows={1} />
        <Field k="audience" title="Độc giả" placeholder="người trẻ 18 đến 35 tuổi" rows={1} />
        <Field k="pov" title="Ngôi kể" placeholder="Ngôi thứ ba, bám sát Lan" rows={1} />
        <div className="md:col-span-2">
          <Field k="premise" title="Tiền đề" placeholder="Ba đến năm câu: ai, muốn gì, cản trở là gì, cái giá là gì" rows={3} />
        </div>
        <Field k="style" title="Giọng văn, phong cách" placeholder="trầm, nhiều hình ảnh, câu ngắn khi căng thẳng; thoại tự nhiên kiểu Hà Nội" rows={3} />
        <Field k="world" title="Thế giới, bối cảnh" placeholder="Hà Nội cuối thập niên 1990, phố Hàng Bạc..." rows={3} />
        <Field k="rules" title="Luật và sự thật không được phá (mỗi ý một dòng)" placeholder={'Lan không biết bơi\nHiệu sách mở từ năm 1975'} rows={4} />
        <Field k="themes" title="Chủ đề" placeholder="niềm tin, ký ức, tha thứ" rows={4} />
        <div className="md:col-span-2">
          <Field k="arcs" title="Các hồi lớn" placeholder={'Hồi 1: ...\nHồi 2: ...\nHồi 3: ...'} rows={5} />
        </div>
        <label className={label}>
          Số chữ mỗi chương
          <input
            type="number"
            min={300}
            max={12000}
            step={100}
            value={words}
            onChange={(e) => mutate((n) => ({ ...n, bible: { ...n.bible, chapterWords: Math.max(300, Math.min(12000, Number(e.target.value) || 2500)) } }))}
            className={field}
          />
        </label>
      </div>
    </div>
  )
}

function CharactersView(): React.JSX.Element {
  const chars = useNovel((s) => s.current?.characters ?? [])
  const mutate = useNovel((s) => s.mutate)
  const set = (id: string, patch: Partial<NovelCharacter>): void =>
    mutate((n) => ({ ...n, characters: n.characters.map((c) => (c.id === id ? { ...c, ...patch } : c)) }))
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[12px] text-muted">
        Tình trạng hiện tại được AI cập nhật sau mỗi chương (bước ghi nhớ) và gửi kèm khi viết chương sau, để nhân vật không quên điều đã biết hay thương tích
        đã có.
      </p>
      {chars.map((c) => (
        <article key={c.id} className="grid gap-2 rounded-xl border border-line bg-surface p-3 md:grid-cols-2">
          <label className={label}>
            Tên
            <input value={c.name} onChange={(e) => set(c.id, { name: e.target.value })} className={field} />
          </label>
          <label className={label}>
            Vai trò
            <input value={c.role} onChange={(e) => set(c.id, { role: e.target.value })} placeholder="nhân vật chính" className={field} />
          </label>
          <label className={`${label} md:col-span-2`}>
            Ngoại hình, tính cách, cách nói, quá khứ
            <textarea rows={2} value={c.profile} onChange={(e) => set(c.id, { profile: e.target.value })} className={field} />
          </label>
          <label className={label}>
            Hướng phát triển
            <textarea rows={2} value={c.arc} onChange={(e) => set(c.id, { arc: e.target.value })} className={field} />
          </label>
          <label className={label}>
            Tình trạng hiện tại
            <textarea rows={2} value={c.state} onChange={(e) => set(c.id, { state: e.target.value })} className={field} />
          </label>
          <button
            type="button"
            onClick={() => mutate((n) => ({ ...n, characters: n.characters.filter((x) => x.id !== c.id) }))}
            className="self-start text-[12px] font-semibold text-muted hover:text-danger"
          >
            Xóa nhân vật
          </button>
        </article>
      ))}
      <button
        type="button"
        onClick={() =>
          mutate((n) => ({ ...n, characters: [...n.characters, { id: newPartId('nv'), name: 'Nhân vật mới', role: '', profile: '', arc: '', state: '' }] }))
        }
        className={`${btn} self-start`}
      >
        Thêm nhân vật
      </button>
    </div>
  )
}

function OutlineView(): React.JSX.Element {
  const n = useNovel((s) => s.current)!
  const mutate = useNovel((s) => s.mutate)
  const runOutline = useNovel((s) => s.runOutline)
  const setView = useNovel((s) => s.setView)
  const busy = useNovel((s) => !!s.job)
  const [count, setCount] = useState(10)
  const [notes, setNotes] = useState('')
  const move = (i: number, d: -1 | 1): void =>
    mutate((x) => {
      const plans = [...x.plans]
      const j = i + d
      if (j < 0 || j >= plans.length) return x
      ;[plans[i], plans[j]] = [plans[j]!, plans[i]!]
      return { ...x, plans }
    })
  return (
    <div className="flex flex-col gap-3">
      <section className="flex flex-col gap-2 rounded-xl border border-accent/40 bg-surface p-4">
        <h2 className="text-[14px] font-semibold">Lập dàn ý bằng AI</h2>
        <p className="text-[12px] text-muted">AI đọc kinh thư, các hồi, sổ mạch truyện và dàn ý đã có, rồi lập tiếp các chương sau.</p>
        <div className="flex flex-wrap items-end gap-3">
          <label className={label}>
            Số chương
            <input
              type="number"
              min={1}
              max={40}
              value={count}
              onChange={(e) => setCount(Math.max(1, Math.min(40, Number(e.target.value) || 1)))}
              className={`${field} w-24`}
            />
          </label>
          <label className={`${label} min-w-60 flex-1`}>
            Ghi chú (không bắt buộc)
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="hồi 2 đẩy nhanh, thêm một cú lật ở chương 15" className={field} />
          </label>
          <button type="button" disabled={busy} onClick={() => void runOutline(count, notes)} className={primary}>
            {n.plans.length ? `Lập tiếp ${count} chương` : `Lập dàn ý ${count} chương`}
          </button>
        </div>
      </section>
      {n.plans.map((p, i) => {
        const written = !!n.chapters[p.id]?.text.trim()
        return (
          <article key={p.id} className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-3">
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-semibold">Chương {i + 1}</span>
              <input
                value={p.title}
                onChange={(e) => mutate((x) => ({ ...x, plans: x.plans.map((q) => (q.id === p.id ? { ...q, title: e.target.value } : q)) }))}
                placeholder="tên chương"
                className="min-w-0 flex-1 rounded-md border border-line bg-surface px-2 py-1 text-[13px]"
              />
              <button type="button" onClick={() => move(i, -1)} className="text-[12px] text-muted hover:text-ink" aria-label="Lên">
                Lên
              </button>
              <button type="button" onClick={() => move(i, 1)} className="text-[12px] text-muted hover:text-ink" aria-label="Xuống">
                Xuống
              </button>
              <button type="button" onClick={() => setView(`chuong:${p.id}`)} className="text-[12px] font-semibold text-accent hover:underline">
                {written ? 'Mở chương' : 'Viết chương'}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (written && !window.confirm(`Xóa chương ${i + 1} cùng phần đã viết?`)) return
                  mutate((x) => {
                    const { [p.id]: _, ...chapters } = x.chapters
                    return { ...x, plans: x.plans.filter((q) => q.id !== p.id), chapters }
                  })
                }}
                className="text-[12px] text-muted hover:text-danger"
              >
                Xóa
              </button>
            </div>
            <textarea
              rows={Math.min(8, Math.max(2, p.beats.split('\n').length))}
              value={p.beats}
              onChange={(e) => mutate((x) => ({ ...x, plans: x.plans.map((q) => (q.id === p.id ? { ...q, beats: e.target.value } : q)) }))}
              placeholder="Các nhịp chính, mỗi dòng một nhịp"
              className="w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[13px]"
            />
          </article>
        )
      })}
      <button
        type="button"
        onClick={() => mutate((x) => ({ ...x, plans: [...x.plans, { id: newPartId('ch'), title: '', beats: '' }] }))}
        className={`${btn} self-start`}
      >
        Thêm chương trống
      </button>
    </div>
  )
}

function ListEditor({
  title,
  items,
  onChange,
  placeholder
}: {
  title: string
  items: string[]
  onChange: (v: string[]) => void
  placeholder: string
}): React.JSX.Element {
  const [text, setText] = useState(items.join('\n'))
  useEffect(() => setText(items.join('\n')), [items])
  return (
    <label className={label}>
      {title} ({items.length})
      <textarea
        rows={Math.min(14, Math.max(3, items.length + 1))}
        value={text}
        placeholder={placeholder}
        onChange={(e) => setText(e.target.value)}
        onBlur={() =>
          onChange(
            text
              .split('\n')
              .map((x) => x.trim())
              .filter(Boolean)
          )
        }
        className={field}
      />
    </label>
  )
}

function LedgerView(): React.JSX.Element {
  const n = useNovel((s) => s.current)!
  const mutate = useNovel((s) => s.mutate)
  const l = n.ledger
  return (
    <div className="flex flex-col gap-4">
      <p className="text-[12px] text-muted">
        Sổ mạch truyện là trí nhớ dài hạn của truyện. Sau mỗi chương, AI đọc chương đó và cập nhật sổ: sự thật mới, tuyến truyện mở hoặc khép, mốc thời gian,
        tình trạng nhân vật. Sổ được gửi kèm khi viết mọi chương sau. Anh sửa thẳng ở đây, mỗi dòng một mục.
      </p>
      <ListEditor
        title="Sự thật đã xác lập"
        items={l.facts}
        onChange={(facts) => mutate((x) => ({ ...x, ledger: { ...x.ledger, facts } }))}
        placeholder="Minh là người gửi thư"
      />
      <section className="flex flex-col gap-1.5">
        <h3 className={label}>Tuyến truyện ({l.threads.filter((t) => t.open).length} đang mở)</h3>
        {l.threads.map((t) => (
          <div key={t.id} className="flex items-center gap-2 text-[13px]">
            <input
              type="checkbox"
              checked={!t.open}
              onChange={(e) =>
                mutate((x) => ({
                  ...x,
                  ledger: { ...x.ledger, threads: x.ledger.threads.map((q) => (q.id === t.id ? { ...q, open: !e.target.checked } : q)) }
                }))
              }
              aria-label="Đã khép lại"
            />
            <span className={t.open ? '' : 'text-muted line-through'}>{t.text}</span>
            {t.since ? <span className="text-[11px] text-muted">từ chương {t.since}</span> : null}
            <button
              type="button"
              onClick={() => mutate((x) => ({ ...x, ledger: { ...x.ledger, threads: x.ledger.threads.filter((q) => q.id !== t.id) } }))}
              className="ml-auto text-[11px] text-muted hover:text-danger"
            >
              Xóa
            </button>
          </div>
        ))}
        <AddThread />
      </section>
      <ListEditor
        title="Mốc thời gian"
        items={l.timeline}
        onChange={(timeline) => mutate((x) => ({ ...x, ledger: { ...x.ledger, timeline } }))}
        placeholder="Chương 1: tối thứ bảy, cuối thu"
      />
    </div>
  )
}

function AddThread(): React.JSX.Element {
  const mutate = useNovel((s) => s.mutate)
  const [text, setText] = useState('')
  const add = (): void => {
    if (!text.trim()) return
    mutate((x) => ({ ...x, ledger: { ...x.ledger, threads: [...x.ledger.threads, { id: newPartId('mt'), text: text.trim(), open: true, since: 0 }] } }))
    setText('')
  }
  return (
    <div className="flex gap-2">
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && add()}
        placeholder="Thêm tuyến truyện"
        className="min-w-0 flex-1 rounded-md border border-line bg-surface px-2 py-1 text-[13px]"
      />
      <button type="button" onClick={add} className={btn}>
        Thêm
      </button>
    </div>
  )
}

function ChapterView({ planId }: { planId: string }): React.JSX.Element {
  const n = useNovel((s) => s.current)!
  const s = useNovel()
  const i = n.plans.findIndex((p) => p.id === planId)
  const plan = n.plans[i]
  const draft = n.chapters[planId]
  const busy = !!s.job
  const [notes, setNotes] = useState('')
  const [instruction, setInstruction] = useState('')
  const [bridge, setBridge] = useState('')
  const [pasted, setPasted] = useState('')
  if (!plan) return <p className="text-[13px] text-muted">Không thấy chương này.</p>
  const text = draft?.text ?? ''
  const words = countWords(text)
  const check = s.checks[planId]
  const prevMissing = i > 0 && !n.chapters[n.plans[i - 1]!.id]?.text.trim()
  const editText = (v: string): void =>
    s.mutate((x) => ({
      ...x,
      chapters: {
        ...x.chapters,
        [planId]: { summary: x.chapters[planId]?.summary ?? '', oneLine: x.chapters[planId]?.oneLine ?? '', text: v, remembered: false, updatedAt: Date.now() }
      }
    }))

  const copyContext = async (): Promise<void> => {
    const ok = await copyText(`${NOVEL_SYSTEM}\n\n${buildChapterRequest(n, i, { notes })}`)
    setBridge(
      ok
        ? 'Đã chép gói bối cảnh và yêu cầu viết chương. Dán vào trang chat (chế độ Đăng nhập), rồi chép chương AI viết dán vào ô văn bản dưới đây.'
        : 'Chưa chép được.'
    )
  }
  const copyMemory = async (): Promise<void> => {
    const ok = await copyText(`${MEMORY_SYSTEM}\n\n${buildMemoryRequest(n, i, text)}`)
    setBridge(ok ? 'Đã chép lệnh ghi nhớ. Dán vào trang chat, rồi chép khối JSON trả về dán vào ô Dán kết quả ghi nhớ.' : 'Chưa chép được.')
  }
  const usePastedMemory = (): void => {
    const m = parseMemory(pasted)
    if (!m) return setBridge('Chưa đọc được kết quả ghi nhớ: cần khối JSON theo lệnh ghi nhớ.')
    s.mutate((x) => applyMemory(x, planId, m))
    setPasted('')
    setBridge('Đã ghi nhớ chương này vào sổ mạch truyện.')
  }

  return (
    <div className="flex flex-col gap-3">
      <section className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-[14px] font-semibold">
            Chương {i + 1}
            {plan.title ? `: ${plan.title}` : ''}
          </h2>
          <span className="text-[12px] text-muted">
            {words.toLocaleString('vi-VN')} / khoảng {n.bible.chapterWords.toLocaleString('vi-VN')} chữ
            {text.trim() ? (draft?.remembered ? ', đã ghi nhớ' : ', chưa ghi nhớ vào sổ mạch truyện') : ''}
          </span>
        </div>
        <label className={label}>
          Dàn ý chương
          <textarea
            rows={Math.min(6, Math.max(2, plan.beats.split('\n').length))}
            value={plan.beats}
            onChange={(e) => s.mutate((x) => ({ ...x, plans: x.plans.map((q) => (q.id === planId ? { ...q, beats: e.target.value } : q)) }))}
            className={field}
          />
        </label>
        <label className={label}>
          Ghi chú cho lần viết này (không bắt buộc)
          <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="kết chương bằng tiếng gõ cửa" className={field} />
        </label>
        {prevMissing ? <p className="text-[12px] text-amber-700">Chương trước chưa có nội dung; AI sẽ chỉ dựa vào dàn ý và sổ mạch truyện để nối.</p> : null}
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" disabled={busy} onClick={() => void s.writeChapter(planId, notes)} className={primary}>
            {text.trim() ? 'Viết lại chương' : 'Viết chương'}
          </button>
          <button type="button" disabled={busy || !text.trim()} onClick={() => void s.continueChapter(planId)} className={btn}>
            Viết tiếp
          </button>
          <button type="button" disabled={busy || !text.trim()} onClick={() => void s.remember(planId)} className={btn}>
            Ghi nhớ mạch truyện
          </button>
          <button type="button" disabled={busy || !text.trim()} onClick={() => void s.check(planId)} className={btn}>
            Soát liền mạch
          </button>
          {s.undo[planId] !== undefined ? (
            <button type="button" disabled={busy} onClick={() => s.undoRevision(planId)} className={btn}>
              Hoàn tác
            </button>
          ) : null}
          <span className="ml-auto flex gap-2">
            {i > 0 ? (
              <button type="button" onClick={() => s.setView(`chuong:${n.plans[i - 1]!.id}`)} className="text-[12px] font-semibold text-accent hover:underline">
                Chương trước
              </button>
            ) : null}
            {i < n.plans.length - 1 ? (
              <button type="button" onClick={() => s.setView(`chuong:${n.plans[i + 1]!.id}`)} className="text-[12px] font-semibold text-accent hover:underline">
                Chương sau
              </button>
            ) : null}
          </span>
        </div>
      </section>

      <textarea
        aria-label="Văn bản chương"
        value={text}
        onChange={(e) => editText(e.target.value)}
        readOnly={busy && s.job?.planId === planId}
        placeholder="Bấm Viết chương, hoặc gõ, dán văn bản chương vào đây."
        className="min-h-[420px] w-full rounded-xl border border-line bg-surface p-4 font-serif text-[15px] leading-8 text-ink"
      />

      <section className="flex flex-wrap items-end gap-2">
        <label className={`${label} min-w-60 flex-1`}>
          Sửa chương theo yêu cầu
          <input
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
            placeholder="thêm nội tâm của Lan ở cảnh cuối, bớt tả cảnh mưa"
            className={field}
          />
        </label>
        <button type="button" disabled={busy || !text.trim() || !instruction.trim()} onClick={() => void s.reviseChapter(planId, instruction)} className={btn}>
          Sửa bằng AI
        </button>
      </section>

      {draft?.summary ? (
        <section className="rounded-xl border border-line bg-surface p-3 text-[13px]">
          <h3 className={label}>Tóm tắt (gửi kèm khi viết các chương sau)</h3>
          <p className="mt-1 leading-relaxed">{draft.summary}</p>
        </section>
      ) : null}

      {check ? (
        <section className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-3 text-[13px]">
          <h3 className="font-semibold">Kết quả soát liền mạch: {check.issues.length ? `${check.issues.length} chỗ cần xem` : 'không thấy lỗi'}</h3>
          {check.verdict ? <p className="text-muted">{check.verdict}</p> : null}
          {check.issues.map((it, k) => (
            <div key={k} className="rounded-lg bg-surface-2 p-2">
              {it.quote ? <p className="italic">"{it.quote}"</p> : null}
              <p className="mt-1">{it.problem}</p>
              {it.fix ? <p className="mt-1 text-muted">Cách sửa: {it.fix}</p> : null}
            </div>
          ))}
        </section>
      ) : null}

      <details className="rounded-xl border border-line bg-surface p-3 text-[13px]">
        <summary className="cursor-pointer font-semibold">Dùng với chat đăng nhập (không tốn khóa API)</summary>
        <div className="mt-2 flex flex-col gap-2">
          <p className="text-[12px] text-muted">
            Chép gói bối cảnh (kinh thư, sổ mạch truyện, tóm tắt, đoạn cuối chương trước, dàn ý) dán vào ChatGPT, Claude, Gemini hay Grok ở chế độ Đăng nhập;
            dán chương AI viết vào ô văn bản ở trên. Sau đó chép lệnh ghi nhớ, dán kết quả JSON vào đây để cập nhật sổ mạch truyện.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void copyContext()} className={btn}>
              Chép gói bối cảnh viết chương
            </button>
            <button type="button" disabled={!text.trim()} onClick={() => void copyMemory()} className={btn}>
              Chép lệnh ghi nhớ
            </button>
          </div>
          <textarea
            rows={3}
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
            placeholder="Dán kết quả ghi nhớ (khối JSON) ở đây"
            className="w-full rounded-lg border border-line bg-surface p-2 font-mono text-[11px]"
          />
          <button type="button" disabled={!pasted.trim()} onClick={usePastedMemory} className={`${btn} self-start`}>
            Dán kết quả ghi nhớ
          </button>
          {bridge ? <p className="text-[12px] text-muted">{bridge}</p> : null}
        </div>
      </details>
    </div>
  )
}

function NovelNav({ n }: { n: Novel }): React.JSX.Element {
  const view = useNovel((s) => s.view)
  const setView = useNovel((s) => s.setView)
  const job = useNovel((s) => s.job)
  const item = (v: NovelView, text: string, extra?: React.ReactNode): React.JSX.Element => (
    <button
      key={v}
      type="button"
      onClick={() => setView(v)}
      aria-current={view === v ? 'page' : undefined}
      className={`flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-[13px] ${view === v ? 'bg-accent-soft font-semibold text-accent-ink' : 'hover:bg-surface-2'}`}
    >
      <span className="min-w-0 flex-1 truncate">{text}</span>
      {extra}
    </button>
  )
  return (
    <nav aria-label="Phần của truyện" className="flex flex-col gap-0.5">
      {item('kinh-thu', 'Kinh thư')}
      {item('nhan-vat', 'Nhân vật', <span className="text-[11px] text-muted">{n.characters.length}</span>)}
      {item('dan-y', 'Dàn ý', <span className="text-[11px] text-muted">{n.plans.length}</span>)}
      {item('mach-truyen', 'Sổ mạch truyện', <span className="text-[11px] text-muted">{n.ledger.threads.filter((t) => t.open).length} mở</span>)}
      <h3 className="mt-3 mb-1 px-2 text-[12px] font-semibold text-muted">Chương</h3>
      {n.plans.length === 0 ? <p className="px-2 text-[12px] text-muted">Chưa có. Lập dàn ý trước.</p> : null}
      {n.plans.map((p, i) => {
        const d = n.chapters[p.id]
        const state = job?.planId === p.id ? 'bg-accent animate-pulse' : !d?.text.trim() ? 'bg-line' : d.remembered ? 'bg-green-600' : 'bg-amber-500'
        return item(
          `chuong:${p.id}`,
          `${i + 1}. ${p.title || 'Chưa đặt tên'}`,
          <span aria-hidden className={`inline-block h-2 w-2 shrink-0 rounded-full ${state}`} />
        )
      })}
    </nav>
  )
}

export function NovelScreen(): React.JSX.Element {
  const s = useNovel()
  const [title, setTitle] = useState('')
  const [exportNote, setExportNote] = useState('')
  useEffect(() => {
    void s.refreshList()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const n = s.current
  const meta = useMemo(() => (n ? novelMeta(n) : null), [n])

  const exportAs = async (kind: 'docx' | 'md'): Promise<void> => {
    if (!n) return
    const md = novelToMarkdown(n)
    const bytes = kind === 'md' ? new TextEncoder().encode(md) : await novelToDocx(md)
    const r = await saveFile(novelTitle(n), kind, bytes)
    setExportNote(r.message)
  }

  return (
    <div className="flex min-h-0 flex-1 gap-4">
      <aside className="flex w-64 shrink-0 flex-col gap-3 overflow-y-auto pr-1">
        <section className="flex flex-col gap-1.5">
          <label className={label} htmlFor="novel-pick">
            Truyện
          </label>
          <select
            id="novel-pick"
            value={n?.id ?? ''}
            onChange={(e) => e.target.value && void s.open(e.target.value)}
            className="rounded-lg border border-line bg-surface px-2 py-1.5 text-[13px]"
          >
            {!n ? <option value="">Chưa có truyện</option> : null}
            {s.list.map((m) => {
              const live = meta && m.id === meta.id ? meta : m
              return (
                <option key={m.id} value={m.id}>
                  {live.title} ({live.written}/{live.chapters} chương)
                </option>
              )
            })}
          </select>
          <div className="flex gap-1.5">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Tên truyện mới"
              className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-2 py-1 text-[12px]"
            />
            <button
              type="button"
              onClick={() => {
                void s.create(title)
                setTitle('')
              }}
              className={btn}
            >
              Tạo
            </button>
          </div>
        </section>
        {n ? <NovelNav n={n} /> : null}
      </aside>

      <section className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <ModelPicker task="tieu_thuyet" value={s.choice} onChange={s.setChoice} />
          <label className="flex items-center gap-1.5 text-[12px]">
            <input type="checkbox" checked={s.autoRemember} onChange={(e) => s.setAutoRemember(e.target.checked)} />
            Tự ghi nhớ mạch truyện sau mỗi chương
          </label>
          {n && meta ? (
            <span className="ml-auto flex items-center gap-2 text-[12px] text-muted">
              {meta.written}/{meta.chapters} chương, {meta.words.toLocaleString('vi-VN')} chữ
              <button type="button" disabled={!meta.written} onClick={() => void exportAs('docx')} className={btn}>
                Xuất .docx
              </button>
              <button type="button" disabled={!meta.written} onClick={() => void exportAs('md')} className={btn}>
                Xuất .md
              </button>
              <button
                type="button"
                onClick={() => window.confirm(`Xóa truyện "${novelTitle(n)}"? Không lấy lại được.`) && void s.remove(n.id)}
                className="text-[12px] font-semibold text-muted hover:text-danger"
              >
                Xóa truyện
              </button>
            </span>
          ) : null}
        </div>
        {exportNote ? <p className="text-[12px] text-muted">{exportNote}</p> : null}
        <JobBar />
        <Messages />
        <div className="min-h-0 flex-1 overflow-y-auto pr-1">
          {!n ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line p-8 text-center">
              <p className="text-[14px] font-semibold">Gõ tên truyện ở cột trái rồi bấm Tạo</p>
              <p className="max-w-lg text-[12px] text-muted">
                Cách làm: dựng kinh thư (ý tưởng, nhân vật, thế giới), lập dàn ý chương, rồi viết từng chương. Sau mỗi chương app ghi nhớ mạch truyện để chương
                sau không mâu thuẫn chương trước.
              </p>
            </div>
          ) : s.view === 'kinh-thu' ? (
            <BibleView />
          ) : s.view === 'nhan-vat' ? (
            <CharactersView />
          ) : s.view === 'dan-y' ? (
            <OutlineView />
          ) : s.view === 'mach-truyen' ? (
            <LedgerView />
          ) : (
            <ChapterView key={s.view} planId={s.view.slice(7)} />
          )}
        </div>
      </section>
    </div>
  )
}
