import pkg from '../../../package.json'
import { APP_NAME, type AppInfo } from '../../shared/appInfo'

// Một giao diện chạy ở hai nơi: trong app Windows (có window.api từ preload)
// và trên trình duyệt (không có window.api). Mọi chỗ khác nhau giữa hai bản đi qua file này.

/** Đang chạy trong app Windows (Electron). */
export function isDesktop(): boolean {
  return typeof window !== 'undefined' && window.api !== undefined && window.api.web === undefined
}

/** Có bộ lệnh gọi API, Thư viện, dự án code: app Windows, hoặc bản web đã dựng sẵn trong trình duyệt. */
export function hasApi(): boolean {
  return typeof window !== 'undefined' && window.api !== undefined
}

export function isWeb(): boolean {
  return typeof window !== 'undefined' && window.api?.web !== undefined
}

export async function getAppInfo(): Promise<AppInfo> {
  if (isDesktop() && window.api) {
    const info = await window.api.getInfo()
    if (info) return info
  }
  return { name: APP_NAME, version: pkg.version, platform: 'web' }
}

/** Chép chữ vào khay nhớ: app Windows qua tiến trình chính, bản web qua trình duyệt. */
export async function copyText(text: string): Promise<boolean> {
  if (window.api) return window.api.clipboard.writeText(text)
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

/** Đọc khay nhớ, chỉ gọi khi anh bấm nút. Trình duyệt có thể hỏi quyền lần đầu. */
export async function readClipboard(): Promise<string | null> {
  if (window.api) return window.api.clipboard.readText()
  try {
    return await navigator.clipboard.readText()
  } catch {
    return null
  }
}

/** Nơi lưu dự án code: app Windows ghi file trên máy, bản web lưu trong trình duyệt. */
export function codeApi(): import('../../shared/codeProject').CodeApi | null {
  return window.api?.code ?? null
}
