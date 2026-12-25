import { create } from 'zustand'
import { persist } from 'zustand/middleware'

// Tùy chọn nhỏ của giao diện, lưu trên máy (bản 1.2.5).

export const WAIT_CHOICES = [45, 90, 150, 0] as const
export type WaitChoice = (typeof WAIT_CHOICES)[number]

interface PrefsState {
  /** Giây chờ chữ đầu tiên (hoặc chờ khi đứng im) trước khi tự đổi sang model dự phòng; 0 là không tự đổi. */
  waitSec: WaitChoice
  setWaitSec: (v: WaitChoice) => void
}

export const usePrefs = create<PrefsState>()(
  persist(
    (set) => ({
      waitSec: 90,
      setWaitSec: (v) => set({ waitSec: v })
    }),
    {
      name: 'ai-studio-pcgx:tuy-chon',
      merge: (persisted, current) => {
        const p = persisted && typeof persisted === 'object' ? (persisted as Record<string, unknown>) : {}
        const w = p['waitSec']
        return { ...current, waitSec: (WAIT_CHOICES as readonly unknown[]).includes(w) ? (w as WaitChoice) : current.waitSec }
      }
    }
  )
)
