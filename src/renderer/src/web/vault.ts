// Két khóa của bản web: khóa API được mã hóa bằng mật khẩu anh đặt (PBKDF2 và AES-GCM của trình duyệt).
// Mật khẩu không lưu ở đâu cả; mỗi lần mở trang anh nhập lại để mở két. Quên mật khẩu thì xóa két và nhập lại khóa.

export interface VaultFile {
  version: 1
  salt: string
  /** Chuỗi mẫu đã mã hóa, để biết mật khẩu nhập đúng hay sai. */
  check: Sealed
  keys: Record<string, Sealed>
}

export interface Sealed {
  iv: string
  data: string
}

const ITERATIONS = 310_000
const CHECK_TEXT = 'ai-studio-pcgx-vault'
export const PASSPHRASE_MIN = 8

function toB64(bytes: Uint8Array): string {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s)
}

function fromB64(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

async function deriveKey(passphrase: string, salt: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

export async function seal(key: CryptoKey, text: string): Promise<Sealed> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(text)))
  return { iv: toB64(iv), data: toB64(data) }
}

export async function open(key: CryptoKey, sealed: Sealed): Promise<string> {
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(sealed.iv) }, key, fromB64(sealed.data))
  return new TextDecoder().decode(plain)
}

/** Tạo két mới với mật khẩu, chưa có khóa nào. */
export async function createVault(passphrase: string): Promise<{ file: VaultFile; key: CryptoKey }> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const key = await deriveKey(passphrase, salt)
  return { file: { version: 1, salt: toB64(salt), check: await seal(key, CHECK_TEXT), keys: {} }, key }
}

/** Mở két bằng mật khẩu: trả về khóa giải mã, hoặc null khi mật khẩu sai. */
export async function unlockVault(file: VaultFile, passphrase: string): Promise<CryptoKey | null> {
  const key = await deriveKey(passphrase, fromB64(file.salt))
  try {
    return (await open(key, file.check)) === CHECK_TEXT ? key : null
  } catch {
    return null
  }
}

export function isVaultFile(v: unknown): v is VaultFile {
  const o = v as VaultFile | null
  return !!o && o.version === 1 && typeof o.salt === 'string' && !!o.check && typeof o.check.iv === 'string' && typeof o.keys === 'object' && o.keys !== null
}
