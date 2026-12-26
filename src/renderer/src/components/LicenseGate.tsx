// Bản 1.2.6: màn kích hoạt khi bản dựng bắt nhập khóa mà máy chưa có khóa hợp lệ.

import { useState } from 'react'
import { LICENSE_STATE_TEXT } from '../../../shared/license'
import { isDesktop } from '../platform'
import { ActivateForm, AdminCard, useLicense } from '../screens/settings/LicenseCard'

export function LicenseGate({ children }: { children: React.ReactNode }): React.JSX.Element {
  const { status, refresh } = useLicense()
  const [admin, setAdmin] = useState(false)
  if (!window.api) return <>{children}</>
  if (!status) return <div className="flex h-full items-center justify-center text-muted">Đang mở...</div>
  if (!status.required || status.state === 'hop_le') return <>{children}</>
  return (
    <div className="h-full overflow-y-auto bg-canvas">
      <section aria-labelledby="title-gate" className="mx-auto w-full max-w-2xl px-8 py-16" data-testid="man-kich-hoat">
        <h1 id="title-gate" className="text-2xl font-bold">
          AI Studio PCGX by thsky
        </h1>
        <p className="mt-2 text-[15px] text-muted">Anh nhập khóa bản quyền do quản trị cấp để dùng app. Khóa không gắn với máy, dùng được trên máy khác.</p>
        {status.state !== 'chua_co' && <p className="mt-3 text-[14px] text-red-700 dark:text-red-300">{LICENSE_STATE_TEXT[status.state]}.</p>}
        <div className="mt-4 rounded-xl border border-line bg-surface p-5">
          <ActivateForm onDone={refresh} />
        </div>
        {isDesktop() ? (
          <>
            <button type="button" className="mt-6 text-[13px] font-semibold text-accent hover:underline" onClick={() => setAdmin((v) => !v)}>
              {admin ? 'Ẩn mục quản trị' : 'Tôi là quản trị, cần cấp khóa'}
            </button>
            {admin && <AdminCard />}
          </>
        ) : null}
      </section>
    </div>
  )
}
