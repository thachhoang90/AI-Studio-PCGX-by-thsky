import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { VENDORS, getVendor } from '../../../../shared/chat'
import type { WorkspaceId } from '../../../../shared/prompts'
import { isDesktop } from '../../platform'
import { useWorkspace } from '../../store/workspace'
import { ChatPane } from './ChatPane'
import { useChatStates } from './useChatStates'

/** App Windows: trang chat chính chủ đặt đè lên vùng trống của khung. */
function EmbeddedChat({ workspace }: { workspace: WorkspaceId }): React.JSX.Element {
  const vendor = useWorkspace((s) => s.vendors[workspace])
  const setVendor = useWorkspace((s) => s.setVendor)
  const showSidebars = useWorkspace((s) => s.showSidebars)
  const states = useChatStates()
  const body = useRef<HTMLDivElement | null>(null)
  const frame = useRef(0)

  const report = useCallback(() => {
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      const el = body.current
      if (!el) return window.api?.chat.setLayout([])
      const r = el.getBoundingClientRect()
      window.api?.chat.setLayout([{ vendor, x: r.left, y: r.top, width: r.width, height: r.height }])
    })
  }, [vendor])

  useLayoutEffect(() => {
    report()
    const ro = new ResizeObserver(report)
    if (body.current) ro.observe(body.current)
    window.addEventListener('resize', report)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', report)
    }
  }, [report, showSidebars])

  // Rời chế độ Đăng nhập thì ẩn trang chat; phiên đăng nhập vẫn giữ.
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current)
      window.api?.chat.setLayout([])
    },
    []
  )

  return <ChatPane ref={body} vendor={vendor} state={states[vendor]} onVendorChange={(v) => setVendor(workspace, v)} />
}

/** Bản web: trình duyệt không cho nhúng trang chat, nên mở ở thẻ mới. */
function WebChatLauncher({ workspace }: { workspace: WorkspaceId }): React.JSX.Element {
  const vendor = useWorkspace((s) => s.vendors[workspace])
  return (
    <section className="flex min-w-0 flex-1 flex-col items-center justify-center gap-4 rounded-xl border border-line bg-surface p-8 text-center">
      <h2 className="text-[15px] font-semibold">Mở trang chat ở thẻ mới</h2>
      <p className="max-w-md text-[13px] leading-relaxed text-muted">
        Bản web không nhúng được trang chat của các hãng. Anh mở trang chat ở thẻ mới, chép mẫu prompt bên trái sang, rồi chép câu trả lời
        về Hộp nhận bên phải.
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        {VENDORS.map((v) => (
          <a
            key={v.id}
            href={v.homeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`rounded-lg px-4 py-2 text-[13px] font-semibold ${
              v.id === vendor ? 'bg-accent text-on-accent' : 'border border-line bg-surface text-ink hover:border-accent'
            }`}
          >
            Mở {v.name}
          </a>
        ))}
      </div>
      <p className="text-[12px] text-muted">Hãng hay dùng ở tab này: {getVendor(vendor).name}</p>
    </section>
  )
}

export function LoginView({ workspace }: { workspace: WorkspaceId }): React.JSX.Element {
  return isDesktop() ? <EmbeddedChat workspace={workspace} /> : <WebChatLauncher workspace={workspace} />
}
