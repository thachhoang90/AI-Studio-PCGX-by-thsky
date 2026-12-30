import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { base32, decodePayload, encodePayload, splitLicense, unbase32 } from '../shared/license'
import { checkLicense, LicenseService } from './license'

const dirs: string[] = []
async function tempDir(): Promise<string> {
  const d = await mkdtemp(join(tmpdir(), 'acm-lic-'))
  dirs.push(d)
  return d
}
afterEach(async () => {
  for (const d of dirs.splice(0)) await rm(d, { recursive: true, force: true })
})

const PW = 'mat-khau-quan-tri'

async function adminWithKey(today = '2026-12-26'): Promise<{ admin: LicenseService; publicKey: string; dir: string }> {
  const dir = await tempDir()
  const admin = new LicenseService(dir, [], [], () => today)
  await admin.load()
  expect(await admin.createAdmin(PW)).toEqual({ ok: true })
  return { admin, publicKey: admin.adminStatus().publicKey, dir }
}

describe('định dạng khóa', () => {
  it('đóng gói rồi đọc lại đúng nội dung, tên tiếng Việt', () => {
    const p = { id: '0a1b2c3d4e', ten: 'Nguyễn Thị Bé Na', cap: '2026-12-26', han: '2027-06-30' }
    expect(decodePayload(encodePayload(p))).toEqual(p)
    expect(decodePayload(encodePayload({ ...p, han: '' }))?.han).toBe('')
  })

  it('base32 đọc lại đúng, chấp nhận chữ thường và chữ O thay số 0', () => {
    const bytes = new Uint8Array([0, 1, 2, 250, 255, 7, 64])
    const text = base32(bytes)
    expect(unbase32(text)).toEqual(bytes)
    expect(unbase32(text.toLowerCase().replace(/0/g, 'o'))).toEqual(bytes)
    expect(unbase32('U!')).toBeNull()
  })

  it('khóa sai dạng hoặc thiếu ký tự thì không tách được', () => {
    expect(splitLicense('AIS1-ABC')).toBeNull()
    expect(splitLicense('')).toBeNull()
    expect(splitLicense(42)).toBeNull()
  })
})

describe('tài khoản quản trị và cấp khóa', () => {
  it('cấp khóa, khóa dùng được ở bản có khóa công khai, bỏ dấu cách và xuống dòng', async () => {
    const { admin, publicKey } = await adminWithKey()
    const r = await admin.issue({ ten: 'Lớp vẽ A', han: '', ghi_chu: 'thử' })
    if (!r.ok) throw new Error(r.error)
    expect(r.key.khoa.startsWith('AIS1-')).toBe(true)
    const pasted = ` ${r.key.khoa.replace(/-/g, '- \n')} `
    const c = checkLicense(pasted, [publicKey], [], '2026-12-26')
    expect(c.state).toBe('hop_le')
    expect(c.info?.ten).toBe('Lớp vẽ A')
    // Bản chưa có khóa công khai, hoặc có khóa công khai khác, thì không nhận.
    expect(checkLicense(r.key.khoa, [], [], '2026-12-26').state).toBe('sai_chu_ky')
    const other = await adminWithKey()
    expect(checkLicense(r.key.khoa, [other.publicKey], [], '2026-12-26').state).toBe('sai_chu_ky')
  })

  it('sửa một ký tự trong khóa thì chữ ký sai', async () => {
    const { admin, publicKey } = await adminWithKey()
    const r = await admin.issue({ ten: 'Mai', han: '' })
    if (!r.ok) throw new Error(r.error)
    const chars = r.key.khoa.split('')
    const i = 12
    chars[i] = chars[i] === 'A' ? 'B' : 'A'
    expect(['sai_chu_ky', 'sai_dang']).toContain(checkLicense(chars.join(''), [publicKey], [], '2026-12-26').state)
  })

  it('hết hạn và thu hồi', async () => {
    const { admin, publicKey } = await adminWithKey()
    const r = await admin.issue({ ten: 'Hùng', han: '2027-01-31' })
    if (!r.ok) throw new Error(r.error)
    expect(checkLicense(r.key.khoa, [publicKey], [], '2027-01-31').state).toBe('hop_le')
    expect(checkLicense(r.key.khoa, [publicKey], [], '2027-02-01').state).toBe('het_han')
    expect(checkLicense(r.key.khoa, [publicKey], [r.key.id], '2027-01-01').state).toBe('thu_hoi')
    expect((await admin.issue({ ten: 'Cũ', han: '2026-12-01' })).ok).toBe(false)
    expect((await admin.issue({ ten: '  ', han: '' })).ok).toBe(false)
  })

  it('đăng nhập bằng mật khẩu, sai mật khẩu bị từ chối, chưa đăng nhập không cấp được', async () => {
    const { dir, publicKey } = await adminWithKey()
    const again = new LicenseService(dir, [publicKey], [], () => '2026-12-26')
    await again.load()
    const st = again.adminStatus()
    expect(st).toMatchObject({ exists: true, loggedIn: false, embedded: true, issued: [] })
    expect((await again.issue({ ten: 'A' })).ok).toBe(false)
    expect(again.login('sai-mat-khau').ok).toBe(false)
    expect(again.login(PW).ok).toBe(true)
    expect((await again.issue({ ten: 'A' })).ok).toBe(true)
    again.logout()
    expect(again.adminStatus().loggedIn).toBe(false)
  })

  it('file quản trị không chứa khóa bí mật ở dạng đọc được', async () => {
    const { dir } = await adminWithKey()
    const raw = await readFile(join(dir, 'quan-tri.json'), 'utf8')
    expect(raw).not.toContain('PRIVATE KEY')
    expect(JSON.parse(raw)).toMatchObject({ format: 'ais-quan-tri', version: 1 })
    expect(raw).not.toContain(PW)
  })

  it('nhận file sao lưu ở máy khác khi đúng mật khẩu, khóa cấp ở máy mới vẫn hợp lệ', async () => {
    const { admin, publicKey } = await adminWithKey()
    const backup = admin.adminBackup()
    const dir2 = await tempDir()
    const other = new LicenseService(dir2, [publicKey], [], () => '2026-12-26')
    await other.load()
    expect((await other.importAdmin(backup, 'sai')).ok).toBe(false)
    expect((await other.importAdmin({ format: 'khac' }, PW)).ok).toBe(false)
    expect((await other.importAdmin(backup, PW)).ok).toBe(true)
    expect((await other.importAdmin(backup, PW)).ok).toBe(false)
    const r = await other.issue({ ten: 'Máy hai' })
    if (!r.ok) throw new Error(r.error)
    expect(checkLicense(r.key.khoa, [publicKey], [], '2026-12-26').state).toBe('hop_le')
  })

  it('danh sách khóa đã cấp lưu lại, thu hồi ghi vào danh sách', async () => {
    const { admin, dir, publicKey } = await adminWithKey()
    const r = await admin.issue({ ten: 'Lan', ghi_chu: 'nhóm 1' })
    if (!r.ok) throw new Error(r.error)
    expect((await admin.setRevoked(r.key.id, true)).ok).toBe(true)
    const again = new LicenseService(dir, [publicKey], [], () => '2026-12-26')
    await again.load()
    again.login(PW)
    expect(again.adminStatus().issued).toMatchObject([{ id: r.key.id, ten: 'Lan', ghi_chu: 'nhóm 1', thu_hoi: true }])
  })
})

describe('người dùng kích hoạt', () => {
  it('bản chưa bật khóa thì không bắt nhập; bản đã bật thì kích hoạt và nhớ khóa', async () => {
    const { admin, publicKey } = await adminWithKey()
    const r = await admin.issue({ ten: 'Bình', han: '' })
    if (!r.ok) throw new Error(r.error)
    const dir = await tempDir()
    const open = new LicenseService(dir, [], [], () => '2026-12-26')
    await open.load()
    expect(open.status()).toEqual({ required: false, state: 'chua_co', info: null })
    const user = new LicenseService(dir, [publicKey], [], () => '2026-12-26')
    await user.load()
    expect(user.status().required).toBe(true)
    expect((await user.activate('AIS1-SAI')).ok).toBe(false)
    const a = await user.activate(r.key.khoa)
    expect(a.ok).toBe(true)
    const again = new LicenseService(dir, [publicKey], [], () => '2026-12-26')
    await again.load()
    expect(again.status()).toMatchObject({ required: true, state: 'hop_le', info: { ten: 'Bình' } })
    // Bản dựng sau thu hồi mã này thì khóa ngừng chạy.
    const later = new LicenseService(dir, [publicKey], [r.key.id], () => '2026-12-26')
    await later.load()
    expect(later.status().state).toBe('thu_hoi')
    await again.removeLicense()
    const after = new LicenseService(dir, [publicKey], [], () => '2026-12-26')
    await after.load()
    expect(after.status().state).toBe('chua_co')
  })
})

import { createPublicKey } from 'node:crypto'
import { ADMIN_PUBLIC_KEYS, REVOKED_KEY_IDS } from '../shared/licenseConfig'

describe('cấu hình bản quyền đóng vào bản dựng', () => {
  it('mỗi khóa công khai là khóa Ed25519 hợp lệ, mã thu hồi đúng dạng', () => {
    for (const x of ADMIN_PUBLIC_KEYS) {
      expect(createPublicKey({ key: { kty: 'OKP', crv: 'Ed25519', x }, format: 'jwk' }).asymmetricKeyType).toBe('ed25519')
    }
    for (const id of REVOKED_KEY_IDS) expect(id).toMatch(/^[0-9a-f]{10}$/)
  })
})
