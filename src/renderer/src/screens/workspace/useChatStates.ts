import { useEffect, useState } from 'react'
import type { ChatViewState, VendorId } from '../../../../shared/chat'

export type ChatStates = Partial<Record<VendorId, ChatViewState>>

/** Trạng thái các trang chat (đang tải, địa chỉ, lỗi) do tiến trình chính báo sang. */
export function useChatStates(): ChatStates {
  const [states, setStates] = useState<ChatStates>({})
  useEffect(() => {
    const api = window.api?.chat
    if (!api) return
    let alive = true
    void api.getStates().then((list) => {
      if (!alive) return
      setStates((prev) => {
        const next = { ...prev }
        for (const s of list) next[s.vendor] = s
        return next
      })
    })
    const off = api.onState((s) => setStates((prev) => ({ ...prev, [s.vendor]: s })))
    return () => {
      alive = false
      off()
    }
  }, [])
  return states
}
