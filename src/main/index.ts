import { app, BrowserWindow, clipboard, dialog, ipcMain, shell, type IpcMainEvent, type IpcMainInvokeEvent } from 'electron'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { APP_NAME, type AppInfo } from '../shared/appInfo'
import { COOKIE_INPUT_MAX, isChatCommand, isVendorId, sanitizeRects } from '../shared/chat'
import { MAX_PASTE_LENGTH } from '../shared/inbox'
import { registerAiIpc } from './aiIpc'
import { registerLibraryIpc } from './libraryIpc'
import { registerCodeIpc } from './codeIpc'
import { registerFontIpc } from './fontIpc'
import { registerNovelIpc } from './novelIpc'
import { registerLicenseIpc } from './licenseIpc'
import { exportsDir, registerStorageIpc } from './storageIpc'
import { flushServices } from './services'
import { ChatViews, clearChatCookies, importChatCookies } from './chatViews'

function isWebUrl(url: string): boolean {
  try {
    const { protocol } = new URL(url)
    return protocol === 'https:' || protocol === 'http:'
  } catch {
    return false
  }
}

let mainWindow: BrowserWindow | null = null
let chatViews: ChatViews | null = null

/** Chỉ nhận lệnh từ giao diện của cửa sổ chính, không nhận từ trang chat nhúng. */
function fromMainWindow(event: IpcMainEvent | IpcMainInvokeEvent): boolean {
  return mainWindow !== null && !mainWindow.isDestroyed() && event.sender === mainWindow.webContents && event.senderFrame === mainWindow.webContents.mainFrame
}

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1366,
    height: 860,
    minWidth: 1024,
    minHeight: 640,
    show: false,
    title: APP_NAME,
    backgroundColor: '#F4F5F7',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })
  mainWindow = win
  chatViews = new ChatViews(win, (key) => {
    if (!win.isDestroyed()) win.webContents.send('shortcut:section', key)
  })
  win.once('ready-to-show', () => win.show())
  // Giao diện tải lại thì ẩn trang chat cho tới khi giao diện báo lại chỗ đặt.
  win.webContents.on('did-start-loading', () => chatViews?.layout([]))
  win.on('closed', () => {
    if (mainWindow === win) {
      mainWindow = null
      chatViews = null
    }
  })

  // Liên kết web mở bằng trình duyệt mặc định, không mở cửa sổ mới trong app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isWebUrl(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  // Cửa sổ chính chỉ hiển thị giao diện của app.
  win.webContents.on('will-navigate', (event, url) => {
    if (url !== win.webContents.getURL()) {
      event.preventDefault()
      if (isWebUrl(url)) void shell.openExternal(url)
    }
  })

  if (!app.isPackaged && process.env['ELECTRON_RENDERER_URL']) {
    void win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    void win.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

ipcMain.handle('app:info', (event): AppInfo | null => {
  if (!fromMainWindow(event)) return null
  return { name: APP_NAME, version: app.getVersion(), platform: 'windows' }
})

// Chat đăng nhập: giao diện báo vùng trống, tiến trình chính đặt trang chat chính chủ vào đó.
ipcMain.on('chat:layout', (event, rects: unknown) => {
  if (fromMainWindow(event)) chatViews?.layout(sanitizeRects(rects))
})

ipcMain.handle('chat:command', (event, vendor: unknown, cmd: unknown) => {
  if (fromMainWindow(event) && isVendorId(vendor) && isChatCommand(cmd)) chatViews?.command(vendor, cmd)
})

ipcMain.handle('chat:states', (event) => (fromMainWindow(event) ? (chatViews?.states() ?? []) : []))

// Đăng nhập bằng cookie: tiến trình chính tự đọc và lọc lại cookie, chỉ nhận cookie thuộc tên miền của hãng.
ipcMain.handle('chat:importCookies', async (event, vendor: unknown, text: unknown) => {
  if (!fromMainWindow(event) || !isVendorId(vendor) || typeof text !== 'string' || text.length > COOKIE_INPUT_MAX) {
    return { ok: false, error: 'Yêu cầu không hợp lệ.' }
  }
  const res = await importChatCookies(vendor, text)
  if (res.ok) chatViews?.command(vendor, 'home')
  return res
})

ipcMain.handle('chat:clearCookies', async (event, vendor: unknown) => {
  if (!fromMainWindow(event) || !isVendorId(vendor)) return false
  const ok = await clearChatCookies(vendor)
  chatViews?.command(vendor, 'home')
  return ok
})

// Khay nhớ: giao diện chỉ gọi khi anh bấm nút chép mẫu hoặc Dán vào Hộp nhận.
ipcMain.handle('clipboard:write', (event, text: unknown) => {
  if (!fromMainWindow(event) || typeof text !== 'string' || text.length > MAX_PASTE_LENGTH) return false
  clipboard.writeText(text)
  return true
})

ipcMain.handle('clipboard:read', (event) => (fromMainWindow(event) ? clipboard.readText() : ''))

registerAiIpc(fromMainWindow)
registerLibraryIpc(fromMainWindow, () => mainWindow)
registerCodeIpc(fromMainWindow)
registerFontIpc(fromMainWindow)
registerNovelIpc(fromMainWindow)
registerLicenseIpc(fromMainWindow, () => mainWindow)
registerStorageIpc(
  fromMainWindow,
  () => mainWindow,
  () => chatViews?.reloadAll()
)

// Lưu file anh xuất ra (kịch bản .docx, .md, .txt). Anh chọn nơi lưu trong hộp thoại của Windows.
const SAVE_FILTERS = {
  docx: { name: 'Tài liệu Word', extensions: ['docx'] },
  md: { name: 'Văn bản Markdown', extensions: ['md'] },
  txt: { name: 'Văn bản', extensions: ['txt'] },
  zip: { name: 'File nén', extensions: ['zip'] },
  png: { name: 'Ảnh PNG', extensions: ['png'] },
  svg: { name: 'Ảnh SVG', extensions: ['svg'] }
} satisfies Record<string, { name: string; extensions: string[] }>

ipcMain.handle('file:saveAs', async (event, name: unknown, kind: unknown, bytes: unknown) => {
  if (!fromMainWindow(event) || !mainWindow) return { ok: false, error: 'Không được phép' }
  if (kind !== 'docx' && kind !== 'md' && kind !== 'txt' && kind !== 'zip' && kind !== 'png' && kind !== 'svg')
    return { ok: false, error: 'Loại file không hợp lệ.' }
  if (!(bytes instanceof Uint8Array) || bytes.length === 0 || bytes.length > 60_000_000) return { ok: false, error: 'Nội dung file không hợp lệ.' }
  const base =
    typeof name === 'string'
      ? name
          .replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ')
          .trim()
          .slice(0, 80)
      : ''
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Lưu file',
    defaultPath: join(exportsDir(), `${base || 'kich-ban'}.${kind}`),
    filters: [{ ...SAVE_FILTERS[kind], extensions: [...SAVE_FILTERS[kind].extensions] }]
  })
  if (result.canceled || !result.filePath) return { ok: false, canceled: true }
  let path = result.filePath
  if (!path.toLowerCase().endsWith(`.${kind}`)) path += `.${kind}`
  try {
    await writeFile(path, bytes)
    return { ok: true, path }
  } catch (err) {
    return { ok: false, error: `Không ghi được file: ${err instanceof Error ? err.message : 'lỗi'}` }
  }
})

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })
  app.setAppUserModelId('vn.thsky.ai-studio-pcgx')
  void app.whenReady().then(() => {
    createWindow()
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })
  app.on('before-quit', () => void flushServices())
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
}
