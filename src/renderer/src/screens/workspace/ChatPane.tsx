import { forwardRef } from 'react'
import { VENDORS, getVendor, hostOf, type ChatCommand, type ChatViewState, type VendorId } from '../../../../shared/chat'
import { useUi } from '../../store/ui'
import { IconBack, IconExternal, IconHome, IconReload } from './icons'

interface Props {
  vendor: VendorId
  state: ChatViewState | undefined
  onVendorChange: (vendor: VendorId) => void
}

function statusText(state: ChatViewState | undefined): string {
  if (!state) return 'Đang mở'
  if (state.error) return state.error
  if (state.loading) return 'Đang tải'
  return hostOf(state.url) || 'Đang mở'
}

function ToolButton({
  label,
  disabled,
  onClick,
  children
}: {
  label: string
  disabled?: boolean
  onClick: () => void
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid h-8 w-8 place-items-center rounded-md text-muted hover:bg-surface-2 hover:text-ink disabled:opacity-40 disabled:hover:bg-transparent"
    >
      {children}
    </button>
  )
}

/** Khung chat: thanh công cụ của app ở trên, vùng dưới để trống cho trang chat chính chủ. */
export const ChatPane = forwardRef<HTMLDivElement, Props>(function ChatPane({ vendor, state, onVendorChange }, bodyRef) {
  const name = getVendor(vendor).name
  const run = (cmd: ChatCommand): void => void window.api?.chat.command(vendor, cmd)
  const setSection = useUi((s) => s.setSection)
  const toCookie = (): void => {
    setSection('cai-dat')
    window.setTimeout(() => document.getElementById('dang-nhap-cookie')?.scrollIntoView({ behavior: 'smooth' }), 300)
  }

  return (
    <section aria-label={`Khung chat ${name}`} className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-line bg-surface">
      <div className="flex h-11 shrink-0 items-center gap-1 border-b border-line px-2">
        <div role="radiogroup" aria-label="Chọn hãng chat" className="flex rounded-lg bg-surface-2 p-0.5">
          {VENDORS.map((v) => (
            <button
              key={v.id}
              type="button"
              role="radio"
              aria-checked={v.id === vendor}
              onClick={() => onVendorChange(v.id)}
              className={`rounded-md px-2.5 py-1 text-[12px] font-semibold ${v.id === vendor ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'}`}
            >
              {v.name}
            </button>
          ))}
        </div>
        <p className={`ml-2 min-w-0 flex-1 truncate text-[12px] ${state?.error ? 'font-semibold text-danger' : 'text-muted'}`} title={state?.url || undefined}>
          {state?.loading && !state.error ? <span aria-hidden="true" className="mr-1.5 inline-block h-2 w-2 animate-pulse rounded-full bg-accent" /> : null}
          {statusText(state)}
        </p>
        <ToolButton label="Quay lại" disabled={!state?.canGoBack} onClick={() => run('back')}>
          <IconBack />
        </ToolButton>
        <ToolButton label="Tải lại" onClick={() => run('reload')}>
          <IconReload />
        </ToolButton>
        <ToolButton label="Về trang đầu" onClick={() => run('home')}>
          <IconHome />
        </ToolButton>
        <ToolButton label="Mở trong trình duyệt" onClick={() => run('external')}>
          <IconExternal />
        </ToolButton>
        <button
          type="button"
          title="Không đăng nhập được trong khung? Đăng nhập bằng cookie ở Cài đặt"
          onClick={toCookie}
          className="ml-1 rounded-md px-2 py-1 text-[12px] font-semibold text-muted hover:bg-surface-2 hover:text-ink"
        >
          Cookie
        </button>
      </div>
      <div ref={bodyRef} className="relative min-h-0 flex-1 bg-white">
        <p className="absolute inset-0 grid place-items-center p-6 text-center text-[13px] text-slate-500">Đang mở trang chat của {name}</p>
      </div>
    </section>
  )
})
