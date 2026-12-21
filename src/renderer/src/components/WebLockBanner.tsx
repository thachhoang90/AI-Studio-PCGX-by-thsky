import { useEffect } from 'react'
import { isWeb } from '../platform'
import { useAi } from '../store/ai'
import { useUi } from '../store/ui'

/** Bản web: két khóa đang khóa mà đã có khóa lưu thì nhắc mở két. */
export function WebLockBanner(): React.JSX.Element | null {
  const status = useAi((s) => s.status)
  const refresh = useAi((s) => s.refresh)
  const section = useUi((s) => s.section)
  const setSection = useUi((s) => s.setSection)

  useEffect(() => {
    if (isWeb()) void refresh()
  }, [refresh, section])

  if (!isWeb() || !status || status.canEncrypt || !status.connections.some((c) => c.hasKey) || section === 'cai-dat') return null
  return (
    <div className="flex shrink-0 items-center gap-3 border-b border-amber-200 bg-amber-50 px-4 py-2 text-[12px] text-amber-900">
      <span>Khóa API đang khóa. Nhập mật khẩu két để dùng chế độ API.</span>
      <button type="button" onClick={() => setSection('cai-dat')} className="rounded-lg border border-amber-300 px-2.5 py-0.5 font-semibold hover:bg-amber-100">
        Mở két
      </button>
    </div>
  )
}
