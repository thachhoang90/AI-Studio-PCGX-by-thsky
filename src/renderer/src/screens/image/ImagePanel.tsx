import { isDesktop } from '../../platform'
import { useEffect, useRef, useState } from 'react'
import type { AskImage } from '../../../../shared/ai'
import { GEMINI_IMAGE_MODELS, IMAGE_COUNT_MAX, REF_IMAGES_MAX, isImageAspect } from '../../../../shared/imageGen'
import { dataUrlToBlob, imageToAsk } from '../../lib/image'
import { useAi } from '../../store/ai'
import { useImageGen } from '../../store/imageGen'
import { fontSuffixFor, useFonts } from '../../store/fonts'
import { useLibrary } from '../../store/library'
import { runPlainJob, useJob, useSessionState } from '../../store/jobs'
import { usePromptTool } from '../../store/promptTool'
import { useUi } from '../../store/ui'
import { ImageThumb, ImageViewer } from '../library/ImageThumb'

type Ref = { image: AskImage; preview: string; label: string }

const VARIATION = 'Create a new variation of the reference image: keep the subject, style and colors, change the composition and details slightly.'

function ResultCard({ id, onVary, onView }: { id: string; onVary: (id: string) => void; onView: (id: string) => void }): React.JSX.Element {
  const forget = useImageGen((s) => s.forget)
  const [msg, setMsg] = useState('')
  const btn = 'rounded-md px-2 py-1 text-[11px] font-semibold text-ink hover:bg-surface-2'
  return (
    <li className="overflow-hidden rounded-xl border border-line bg-surface">
      <button type="button" onClick={() => onView(id)} className="block w-full" title="Xem lớn">
        <ImageThumb id={id} alt="Ảnh vừa tạo" className="aspect-square w-full object-contain bg-surface-2" />
      </button>
      <div className="flex flex-wrap items-center gap-0.5 border-t border-line p-1">
        <button type="button" className={btn} onClick={() => void window.api?.library.saveImageAs(id).then((r) => setMsg(r.ok ? 'Đã lưu' : ''))}>
          Lưu về máy
        </button>
        <button type="button" className={btn} onClick={() => void window.api?.library.copyImage(id).then((ok) => setMsg(ok ? 'Đã chép' : 'Chưa chép được'))}>
          Chép ảnh
        </button>
        <button type="button" className={btn} onClick={() => onVary(id)}>
          Biến thể
        </button>
        {isDesktop() ? (
          <button type="button" className={btn} onClick={() => void window.api?.library.reveal(id)}>
            Mở thư mục
          </button>
        ) : null}
        <button type="button" className={`${btn} ml-auto text-muted`} onClick={() => forget([id])} title="Ảnh vẫn còn trong Thư viện">
          Ẩn
        </button>
      </div>
      {msg ? <p className="px-2 pb-1 text-[11px] text-ok">{msg}</p> : null}
    </li>
  )
}

/** Tạo ảnh bằng Gemini từ prompt (vừa chuẩn hoá hoặc anh tự viết), lưu tự động vào Thư viện. */
const NO_REFS: Ref[] = []

export function ImagePanel({ design = false }: { design?: boolean }): React.JSX.Element {
  const fontsOn = useFonts((s) => s.onlyListed && s.fonts.length > 0)
  const g = useImageGen()
  const aspect = usePromptTool((s) => s.aspect)
  const setAspect = usePromptTool((s) => s.setInput)
  const active = usePromptTool((s) => s.results.find((r) => r.id === s.activeId) ?? null)
  const status = useAi((s) => s.status)
  const refreshAi = useAi((s) => s.refresh)
  const refreshLibrary = useLibrary((s) => s.refresh)
  const setSection = useUi((s) => s.setSection)
  // Ảnh tham chiếu, lời báo và việc đang tạo ảnh giữ ngoài màn hình (bản 1.2.3): chuyển thẻ hay mục rồi quay lại vẫn còn.
  const [refs, setRefs] = useSessionState<Ref[]>('tao-anh:tham-chieu', NO_REFS)
  const busy = useJob('tao-anh') !== null
  const [error, setError] = useSessionState('tao-anh:loi', '')
  const [note, setNote] = useSessionState('tao-anh:bao', '')
  const [viewing, setViewing] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    void refreshAi()
  }, [refreshAi])

  // Ảnh tham chiếu gửi sang từ Phân tích ảnh hay Thiết kế.
  const pending = useImageGen((x) => x.pendingRefs)
  const setPending = useImageGen((x) => x.setPendingRefs)
  useEffect(() => {
    if (pending) {
      setRefs(pending.slice(0, REF_IMAGES_MAX))
      setPending(null)
    }
  }, [pending, setPending])

  const google = status?.connections.find((c) => c.id === 'google')
  const hasKey = Boolean(google?.hasKey)
  const extraModels = (google?.models ?? []).filter((m) => m.category === 'image' && !GEMINI_IMAGE_MODELS.includes(m.id)).map((m) => m.id)
  const models = [...GEMINI_IMAGE_MODELS, ...extraModels]

  const addRef = async (file: Blob | null | undefined, label = 'Ảnh tham chiếu'): Promise<void> => {
    if (!file) return
    if (refs.length >= REF_IMAGES_MAX) return setError(`Tối đa ${REF_IMAGES_MAX} ảnh tham chiếu.`)
    try {
      const r = await imageToAsk(file, 1536)
      setRefs((x) => [...x, { ...r, label }].slice(0, REF_IMAGES_MAX))
      setError('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không đọc được ảnh.')
    }
  }

  const generate = async (prompt: string, useRefs: Ref[]): Promise<void> => {
    const api = window.api
    if (!api || !prompt.trim() || !isImageAspect(aspect) || busy) return
    setError('')
    setNote('')
    await runPlainJob('tao-anh', async () => {
      // Tab Thiết kế, công tắc font quy định bật: thêm dòng kiểu chữ nếu prompt chưa nhắc tới font nào trong danh sách.
      const suffix = design ? fontSuffixFor(prompt) : ''
      const r = await api.images.generate({
        model: g.model,
        prompt: suffix ? `${prompt.trim()}\n${suffix}` : prompt,
        aspect,
        count: g.count,
        refs: useRefs.map((x) => x.image)
      })
      if (!r.ok) return setError(r.error)
      g.addRecent(r.items.map((i) => i.id))
      void refreshLibrary()
      void useLibrary.getState().refreshCost()
      setNote(`Đã tạo ${r.items.length} ảnh, đã lưu vào Thư viện.${r.errors.length ? ` Có ảnh lỗi: ${r.errors[0]}` : ''}`)
    })
  }

  const vary = async (id: string): Promise<void> => {
    const url = await window.api?.library.image(id)
    if (!url) return
    const blob = dataUrlToBlob(url)
    const r = await imageToAsk(blob, 1536)
    const ref: Ref = { ...r, label: 'Ảnh gốc cho biến thể' }
    setRefs([ref])
    await generate(g.prompt.trim() ? `${VARIATION}\n${g.prompt}` : VARIATION, [ref])
  }

  const chip = (on: boolean): string =>
    `rounded-full border px-2.5 py-1 text-[12px] font-medium ${on ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line bg-surface text-ink hover:border-accent'}`

  return (
    <div
      className="flex flex-col gap-3"
      onPaste={(e) => {
        const file = [...e.clipboardData.items].find((i) => i.type.startsWith('image/'))?.getAsFile()
        if (file) {
          e.preventDefault()
          void addRef(file)
        }
      }}
    >
      {!hasKey ? (
        <p className="rounded-lg bg-amber-50 p-3 text-[13px] text-amber-900">
          Tạo ảnh cần khóa Google (Gemini) chính thức; KingOfAPI không có model tạo ảnh.{' '}
          <button type="button" onClick={() => setSection('cai-dat')} className="font-semibold text-accent hover:underline">
            Vào Cài đặt
          </button>
        </p>
      ) : null}
      <div className="flex items-center gap-2">
        <label htmlFor="image-prompt" className="text-[13px] font-semibold">
          Prompt tạo ảnh
        </label>
        {active ? (
          <button type="button" onClick={() => g.setPrompt(active.prompt)} className="ml-auto text-[12px] font-semibold text-accent hover:underline">
            Dùng prompt vừa chuẩn hoá
          </button>
        ) : null}
      </div>
      {design && fontsOn ? (
        <p className="text-[12px] text-muted">
          Font quy định đang bật: nếu prompt chưa nêu font nào trong danh sách, app tự thêm một dòng kiểu chữ khi tạo ảnh.
        </p>
      ) : null}
      <textarea
        id="image-prompt"
        rows={4}
        value={g.prompt}
        onChange={(e) => g.setPrompt(e.target.value)}
        placeholder="Dán prompt tiếng Anh, hoặc bấm Dùng prompt vừa chuẩn hoá"
        className="w-full rounded-lg border border-line bg-surface p-3 text-[13px] leading-relaxed placeholder:text-muted/70"
      />
      <div className="flex flex-wrap items-center gap-4 text-[12px]">
        <label className="flex items-center gap-2">
          <span className="font-semibold text-muted">Model</span>
          <select value={g.model} onChange={(e) => g.setModel(e.target.value)} className="rounded-lg border border-line bg-surface px-2 py-1">
            {models.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-1.5">
          <span className="font-semibold text-muted">Số ảnh</span>
          {Array.from({ length: IMAGE_COUNT_MAX }, (_, i) => i + 1).map((n) => (
            <button key={n} type="button" onClick={() => g.setCount(n)} className={chip(g.count === n)}>
              {n}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <span className="font-semibold text-muted">Khổ</span>
          {(['16:9', '9:16', '1:1', '4:5'] as const).map((a) => (
            <button key={a} type="button" onClick={() => setAspect({ aspect: a })} className={chip(aspect === a)}>
              {a}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="text-[12px] font-semibold text-muted">
          Ảnh tham chiếu (tối đa {REF_IMAGES_MAX}, không bắt buộc): nhân vật, sản phẩm hay phong cách cần giữ
        </p>
        <div className="mt-1 flex flex-wrap items-start gap-2">
          {refs.map((r, i) => (
            <div key={i} className="relative">
              <img src={r.preview} alt={r.label} title={r.label} className="h-20 w-20 rounded-lg border border-line object-cover" />
              <button
                type="button"
                aria-label="Bỏ ảnh này"
                onClick={() => setRefs((x) => x.filter((_, j) => j !== i))}
                className="absolute -top-1.5 -right-1.5 grid h-5 w-5 place-items-center rounded-full bg-ink text-[11px] text-white"
              >
                x
              </button>
            </div>
          ))}
          {refs.length < REF_IMAGES_MAX ? (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                void addRef(e.dataTransfer.files[0])
              }}
              className="grid h-20 w-40 place-items-center rounded-lg border border-dashed border-line p-2 text-center text-[11px] text-muted"
            >
              <span>
                Kéo ảnh vào, Ctrl+V, hoặc{' '}
                <button type="button" onClick={() => fileRef.current?.click()} className="font-semibold text-accent hover:underline">
                  chọn ảnh
                </button>
              </span>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  void addRef(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
            </div>
          ) : null}
        </div>
      </div>
      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={busy || !hasKey || !g.prompt.trim()}
          onClick={() => void generate(g.prompt, refs)}
          className="rounded-lg bg-accent px-4 py-2 text-[13px] font-semibold text-on-accent hover:opacity-90 disabled:opacity-50"
        >
          {busy ? 'Đang tạo ảnh...' : `Tạo ${g.count} ảnh`}
        </button>
        <span className="text-[12px] text-muted">Mỗi ảnh là một lượt gọi Gemini, tính tiền theo bảng giá của Google.</span>
      </div>
      {busy ? (
        <p className="flex items-center gap-2 text-[13px] text-muted">
          <span aria-hidden="true" className="inline-block h-2 w-2 animate-pulse rounded-full bg-accent" />
          Gemini đang vẽ, thường mất 10 đến 60 giây.
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-[13px] text-danger">
          {error}
        </p>
      ) : null}
      {note ? <p className="text-[12px] text-ok">{note}</p> : null}
      {g.recent.length ? (
        <section>
          <h3 className="mb-2 text-[13px] font-semibold">Ảnh vừa tạo</h3>
          <ul className="grid grid-cols-2 gap-3 xl:grid-cols-3">
            {g.recent.map((id) => (
              <ResultCard key={id} id={id} onVary={(x) => void vary(x)} onView={setViewing} />
            ))}
          </ul>
        </section>
      ) : null}
      {viewing ? <ImageViewer id={viewing} onClose={() => setViewing(null)} /> : null}
    </div>
  )
}
