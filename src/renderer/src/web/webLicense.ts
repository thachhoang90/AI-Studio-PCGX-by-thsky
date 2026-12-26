// Khóa bản quyền ở bản web (bản 1.2.6). Kiểm chữ ký Ed25519 bằng WebCrypto của trình duyệt, lưu khóa
// trong trình duyệt. Bản web chỉ nhập và kiểm khóa; tạo tài khoản quản trị và cấp khóa làm ở app Windows.

import { judgeLicense, splitLicense, todayIso, type AdminResult, type LicenseState, type LicenseStatus } from '../../../shared/license'
import { ADMIN_PUBLIC_KEYS, REVOKED_KEY_IDS } from '../../../shared/licenseConfig'
import type { AppApi } from '../../../preload/api'
import { idbDel, idbGet, idbSet } from './idb'

const KEY = 'license:khoa'

function fromBase64Url(s: string): Uint8Array {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4))
  return Uint8Array.from(b, (c) => c.charCodeAt(0))
}

export async function verifyWith(x: string, payload: Uint8Array, signature: Uint8Array): Promise<boolean> {
  try {
    const key = await crypto.subtle.importKey('raw', fromBase64Url(x) as BufferSource, { name: 'Ed25519' }, false, ['verify'])
    return await crypto.subtle.verify({ name: 'Ed25519' }, key, signature as BufferSource, payload as BufferSource)
  } catch {
    return false
  }
}

async function check(text: unknown): Promise<{ state: LicenseState; info: LicenseStatus['info'] }> {
  const parts = splitLicense(text)
  if (!parts) return { state: typeof text === 'string' && text.trim() ? 'sai_dang' : 'chua_co', info: null }
  let ok = false
  for (const x of ADMIN_PUBLIC_KEYS) if (await verifyWith(x, parts.payload, parts.signature)) ok = true
  return { state: judgeLicense(parts.info, ok, todayIso(), REVOKED_KEY_IDS), info: parts.info }
}

const ADMIN_WEB = 'Quản trị khóa chỉ có trong app Windows.'

export function webLicenseApi(): Pick<AppApi, 'license' | 'admin'> {
  return {
    license: {
      status: async () => {
        const required = ADMIN_PUBLIC_KEYS.length > 0
        const text = await idbGet<string>(KEY)
        if (!text) return { required, state: 'chua_co', info: null }
        return { required, ...(await check(text)) }
      },
      activate: async (text): Promise<AdminResult<{ status: LicenseStatus }>> => {
        const r = await check(text)
        if (r.state !== 'hop_le') {
          const why: Record<string, string> = {
            het_han: 'Khóa đã hết hạn.',
            thu_hoi: 'Khóa đã bị thu hồi.',
            sai_chu_ky: ADMIN_PUBLIC_KEYS.length
              ? 'Khóa không do quản trị của app cấp.'
              : 'Bản app này chưa có khóa công khai của quản trị nên chưa kiểm được khóa.',
            sai_dang: 'Khóa sai dạng, anh chép lại đủ cả dòng.',
            chua_co: 'Anh dán khóa vào ô trước.'
          }
          return { ok: false, error: why[r.state] ?? 'Khóa không dùng được.' }
        }
        await idbSet(KEY, text.trim())
        return { ok: true, status: { required: ADMIN_PUBLIC_KEYS.length > 0, ...r } }
      },
      remove: async () => {
        await idbDel(KEY)
        return true
      }
    },
    admin: {
      status: async () => ({ exists: false, loggedIn: false, publicKey: '', embedded: false, issued: [] }),
      create: async () => ({ ok: false, error: ADMIN_WEB }),
      login: async () => ({ ok: false, error: ADMIN_WEB }),
      logout: async () => true,
      issue: async () => ({ ok: false, error: ADMIN_WEB }),
      revoke: async () => ({ ok: false, error: ADMIN_WEB }),
      exportBackup: async () => ({ ok: false, error: ADMIN_WEB }),
      importBackup: async () => ({ ok: false, error: ADMIN_WEB })
    }
  }
}
