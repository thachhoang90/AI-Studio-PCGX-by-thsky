// Nối khóa bản quyền và tài khoản quản trị với giao diện (bản 1.2.6).

import { readFile, writeFile } from 'node:fs/promises'
import { app, BrowserWindow, dialog, ipcMain, type IpcMainInvokeEvent } from 'electron'
import type { AdminResult, AdminStatus, IssuedKey, LicenseStatus } from '../shared/license'
import { ADMIN_PUBLIC_KEYS, REVOKED_KEY_IDS } from '../shared/licenseConfig'
import { LicenseService } from './license'

let service: LicenseService | null = null

async function ready(): Promise<LicenseService> {
  if (!service) service = new LicenseService(app.getPath('userData'), ADMIN_PUBLIC_KEYS, REVOKED_KEY_IDS)
  await service.load()
  return service
}

export function registerLicenseIpc(isTrusted: (event: IpcMainInvokeEvent) => boolean, getWindow: () => BrowserWindow | null): void {
  const denied = { ok: false as const, error: 'Không được phép' }
  const handle = <R>(channel: string, deniedValue: R, fn: (...args: unknown[]) => Promise<R>): void => {
    ipcMain.handle(channel, async (event, ...args) => {
      if (!isTrusted(event)) return deniedValue
      try {
        return await fn(...args)
      } catch (err) {
        console.error(`[${channel}]`, err instanceof Error ? err.message : 'lỗi')
        return deniedValue
      }
    })
  }
  const fail: LicenseStatus = { required: false, state: 'chua_co', info: null }

  handle<LicenseStatus>('license:status', fail, async () => (await ready()).status())
  handle<AdminResult<{ status: LicenseStatus }>>('license:activate', denied, async (text) => (await ready()).activate(text))
  handle<boolean>('license:remove', false, async () => {
    await (await ready()).removeLicense()
    return true
  })

  const emptyAdmin: AdminStatus = { exists: false, loggedIn: false, publicKey: '', embedded: false, issued: [] }
  handle<AdminStatus>('admin:status', emptyAdmin, async () => (await ready()).adminStatus())
  handle<AdminResult>('admin:create', denied, async (password) => (await ready()).createAdmin(password))
  handle<AdminResult>('admin:login', denied, async (password) => (await ready()).login(password))
  handle<boolean>('admin:logout', false, async () => {
    ;(await ready()).logout()
    return true
  })
  handle<AdminResult<{ key: IssuedKey }>>('admin:issue', denied, async (input) => (await ready()).issue(input))
  handle<AdminResult>('admin:revoke', denied, async (id, revoked) => (await ready()).setRevoked(id, revoked === true))

  // Sao lưu tài khoản quản trị ra file (khóa bí mật vẫn được mã hóa bằng mật khẩu).
  handle<AdminResult<{ canceled?: boolean }>>('admin:export', denied, async () => {
    const backup = (await ready()).adminBackup()
    if (!backup) return { ok: false, error: 'Anh đăng nhập quản trị trước.' }
    const win = getWindow()
    const options: Electron.SaveDialogOptions = {
      title: 'Lưu file quản trị',
      defaultPath: 'quan-tri-ai-studio-pcgx.json',
      filters: [{ name: 'File quản trị', extensions: ['json'] }]
    }
    const picked = win ? await dialog.showSaveDialog(win, options) : await dialog.showSaveDialog(options)
    if (picked.canceled || !picked.filePath) return { ok: true, canceled: true }
    await writeFile(picked.filePath, `${JSON.stringify(backup, null, 2)}\n`, 'utf8')
    return { ok: true }
  })

  // Nhận file quản trị từ máy khác: chọn file, kiểm mật khẩu.
  handle<AdminResult<{ canceled?: boolean }>>('admin:import', denied, async (password) => {
    const win = getWindow()
    const options: Electron.OpenDialogOptions = {
      title: 'Chọn file quản trị',
      properties: ['openFile'],
      filters: [{ name: 'File quản trị', extensions: ['json'] }]
    }
    const picked = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options)
    const file = picked.filePaths[0]
    if (picked.canceled || !file) return { ok: true, canceled: true }
    let content: unknown = null
    try {
      const raw = await readFile(file, 'utf8')
      content = raw.length < 20_000 ? JSON.parse(raw) : null
    } catch {
      content = null
    }
    return (await ready()).importAdmin(content, password)
  })
}
