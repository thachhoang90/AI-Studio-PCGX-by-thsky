import { BrowserWindow, Menu, WebContentsView, session, shell, type MenuItemConstructorOptions, type Session, type WebContents } from 'electron'
import {
  VENDORS,
  decideNavigation,
  decidePopup,
  externalUrlFor,
  getVendor,
  parseCookieInput,
  type ChatCommand,
  type CookieImportResult,
  type ChatViewState,
  type PaneRect,
  type VendorId
} from '../shared/chat'

// Khung chat nhúng: mỗi hãng một WebContentsView với vùng lưu phiên riêng.
// App chỉ hiển thị trang chính chủ: không chèn mã, không đọc nội dung trang,
// không tự gõ hay tự gửi. Anh tự chat và tự sao chép.

const preparedSessions = new Set<string>()

function prepareSession(partition: string): Session {
  const ses = session.fromPartition(partition)
  if (preparedSessions.has(partition)) return ses
  preparedSessions.add(partition)

  // Quyền trang chat được xin: chép vào khay nhớ (nút Sao chép của trang),
  // toàn màn hình, và micro khi anh bấm nói. Các quyền khác từ chối.
  ses.setPermissionRequestHandler((_wc, permission, callback, details) => {
    if (permission === 'clipboard-sanitized-write' || permission === 'fullscreen') return callback(true)
    if (permission === 'media') {
      const types = 'mediaTypes' in details ? (details.mediaTypes ?? []) : []
      return callback(types.length > 0 && types.every((t) => t === 'audio'))
    }
    callback(false)
  })
  ses.setPermissionCheckHandler((_wc, permission, _origin, details) => {
    if (permission === 'clipboard-sanitized-write' || permission === 'fullscreen') return true
    if (permission === 'media') return details.mediaType === 'audio'
    return false
  })
  return ses
}

function contextMenuFor(wc: WebContents, params: Electron.ContextMenuParams): MenuItemConstructorOptions[] {
  const items: MenuItemConstructorOptions[] = []
  const f = params.editFlags
  if (params.isEditable) {
    items.push(
      { label: 'Hoàn tác', role: 'undo', enabled: f.canUndo },
      { label: 'Làm lại', role: 'redo', enabled: f.canRedo },
      { type: 'separator' },
      { label: 'Cắt', role: 'cut', enabled: f.canCut }
    )
  }
  if (params.isEditable || params.selectionText) items.push({ label: 'Sao chép', role: 'copy', enabled: f.canCopy })
  if (params.isEditable) {
    items.push({ label: 'Dán', role: 'paste', enabled: f.canPaste }, { label: 'Chọn hết', role: 'selectAll' })
  }
  if (params.mediaType === 'image' && params.srcURL) {
    if (items.length) items.push({ type: 'separator' })
    items.push(
      { label: 'Sao chép ảnh', click: () => wc.copyImageAt(params.x, params.y) },
      { label: 'Lưu ảnh về máy...', click: () => wc.downloadURL(params.srcURL) }
    )
  }
  if (params.linkURL && decideNavigation(params.linkURL) !== 'block') {
    if (items.length) items.push({ type: 'separator' })
    items.push({ label: 'Mở liên kết bằng trình duyệt', click: () => void shell.openExternal(params.linkURL) })
  }
  if (items.length) items.push({ type: 'separator' })
  items.push({ label: 'Tải lại trang', click: () => wc.reload() })
  return items
}

function errorText(code: number, description: string): string {
  if (code === -106) return 'Máy chưa có mạng'
  if (code === -105) return 'Không tìm thấy trang'
  return `Không mở được trang (${description || code})`
}

export class ChatViews {
  private readonly views = new Map<VendorId, WebContentsView>()
  private readonly errors = new Map<VendorId, string>()
  private destroyed = false

  constructor(
    private readonly win: BrowserWindow,
    private readonly onShortcut: (key: string) => void
  ) {
    win.on('closed', () => this.destroy())
  }

  /** Đặt các khung chat đúng chỗ giao diện chừa ra; hãng không có trong danh sách thì ẩn. */
  layout(rects: PaneRect[]): void {
    if (this.destroyed) return
    const zoom = this.win.webContents.getZoomFactor()
    const shown = new Set<VendorId>()
    for (const r of rects) {
      const view = this.ensure(r.vendor)
      view.setBounds({
        x: Math.round(r.x * zoom),
        y: Math.round(r.y * zoom),
        width: Math.round(r.width * zoom),
        height: Math.round(r.height * zoom)
      })
      view.setVisible(true)
      shown.add(r.vendor)
    }
    for (const [vendor, view] of this.views) if (!shown.has(vendor)) view.setVisible(false)
  }

  command(vendor: VendorId, cmd: ChatCommand): void {
    if (this.destroyed) return
    const view = this.views.get(vendor)
    const wc = view?.webContents
    switch (cmd) {
      case 'external':
        void shell.openExternal(externalUrlFor(vendor, wc?.getURL() ?? ''))
        return
      case 'home':
        this.errors.delete(vendor)
        void this.ensure(vendor).webContents.loadURL(getVendor(vendor).homeUrl)
        return
      case 'reload':
        this.errors.delete(vendor)
        if (wc && wc.getURL()) wc.reload()
        else void this.ensure(vendor).webContents.loadURL(getVendor(vendor).homeUrl)
        return
      case 'back':
        if (wc?.navigationHistory.canGoBack()) wc.navigationHistory.goBack()
        return
      case 'forward':
        if (wc?.navigationHistory.canGoForward()) wc.navigationHistory.goForward()
        return
    }
  }

  /** Tải lại các trang chat đang mở (sau khi xóa dữ liệu đăng nhập). */
  reloadAll(): void {
    for (const view of this.views.values()) if (view.webContents.getURL()) view.webContents.reload()
  }

  states(): ChatViewState[] {
    return VENDORS.filter((v) => this.views.has(v.id)).map((v) => this.stateOf(v.id))
  }

  private stateOf(vendor: VendorId): ChatViewState {
    const wc = this.views.get(vendor)?.webContents
    return {
      vendor,
      url: wc?.getURL() ?? '',
      title: wc?.getTitle() ?? '',
      loading: wc?.isLoading() ?? false,
      canGoBack: wc?.navigationHistory.canGoBack() ?? false,
      canGoForward: wc?.navigationHistory.canGoForward() ?? false,
      error: this.errors.get(vendor) ?? ''
    }
  }

  private emit(vendor: VendorId): void {
    if (this.destroyed || this.win.isDestroyed()) return
    this.win.webContents.send('chat:state', this.stateOf(vendor))
  }

  private ensure(vendor: VendorId): WebContentsView {
    const existing = this.views.get(vendor)
    if (existing) return existing

    const { partition, homeUrl } = getVendor(vendor)
    prepareSession(partition)
    const view = new WebContentsView({
      webPreferences: {
        partition,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true
      }
    })
    view.setBackgroundColor('#FFFFFF')
    view.setVisible(false)
    this.win.contentView.addChildView(view)
    this.views.set(vendor, view)
    this.guard(view.webContents, vendor, true)
    void view.webContents.loadURL(homeUrl)
    return view
  }

  /** Quy tắc chung cho khung chat và các cửa sổ đăng nhập bật lên từ nó. */
  private guard(wc: WebContents, vendor: VendorId, isMain: boolean): void {
    const { partition } = getVendor(vendor)

    wc.setWindowOpenHandler(({ url }) => {
      const decision = decidePopup(url, vendor)
      if (decision === 'popup') {
        return {
          action: 'allow',
          overrideBrowserWindowOptions: {
            width: 520,
            height: 720,
            parent: this.win,
            autoHideMenuBar: true,
            webPreferences: { partition, contextIsolation: true, nodeIntegration: false, sandbox: true }
          }
        }
      }
      if (decision === 'external') void shell.openExternal(url)
      return { action: 'deny' }
    })
    wc.on('did-create-window', (child) => this.guard(child.webContents, vendor, false))

    wc.on('will-navigate', (event, url) => {
      const decision = decideNavigation(url)
      if (decision === 'allow') return
      event.preventDefault()
      if (decision === 'external') void shell.openExternal(url)
    })
    wc.on('will-redirect', (event, url) => {
      if (decideNavigation(url) !== 'allow') event.preventDefault()
    })

    wc.on('context-menu', (_event, params) => {
      Menu.buildFromTemplate(contextMenuFor(wc, params)).popup()
    })

    if (!isMain) return

    // Ctrl+1..9 vẫn chuyển mục khi con trỏ đang ở trong khung chat.
    wc.on('before-input-event', (event, input) => {
      if (input.type === 'keyDown' && (input.control || input.meta) && !input.alt && /^[1-9]$/.test(input.key)) {
        event.preventDefault()
        this.onShortcut(input.key)
      }
    })

    const update = (): void => this.emit(vendor)
    wc.on('did-start-loading', () => {
      this.errors.delete(vendor)
      update()
    })
    wc.on('did-stop-loading', update)
    wc.on('did-navigate', update)
    wc.on('did-navigate-in-page', update)
    wc.on('page-title-updated', update)
    wc.on('did-fail-load', (_e, code, description, _url, isMainFrame) => {
      if (!isMainFrame || code === -3) return // -3: điều hướng bị hủy, không phải lỗi
      this.errors.set(vendor, errorText(code, description))
      update()
    })
    wc.on('render-process-gone', () => {
      this.errors.set(vendor, 'Trang bị dừng đột ngột, bấm Tải lại')
      update()
    })
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    for (const view of this.views.values()) {
      if (!view.webContents.isDestroyed()) view.webContents.close()
    }
    this.views.clear()
  }
}

// ---------- Đăng nhập bằng cookie (bản 1.2.4) ----------
// Cookie đi thẳng vào kho cookie của khung chat hãng đó. Bản cài bật mã hóa kho cookie bằng tài khoản Windows
// (cầu chì enableCookieEncryption trong electron-builder.yml), nên cookie không nằm dạng chữ thường trên ổ đĩa.

const COOKIE_DEFAULT_DAYS = 30

export async function importChatCookies(vendor: VendorId, text: string): Promise<CookieImportResult> {
  const parsed = parseCookieInput(text, vendor)
  if (parsed.error) return { ok: false, error: parsed.error }
  const ses = prepareSession(getVendor(vendor).partition)
  const fallback = Math.floor(Date.now() / 1000) + COOKIE_DEFAULT_DAYS * 86400
  let count = 0
  let skipped = parsed.skipped
  for (const c of parsed.cookies) {
    try {
      // Cookie không có hạn sẽ mất khi tắt app; đặt hạn 30 ngày, trang của hãng tự gia hạn khi anh dùng.
      await ses.cookies.set({ ...c, expirationDate: c.expirationDate ?? fallback })
      count++
    } catch {
      skipped++
    }
  }
  await ses.cookies.flushStore()
  if (!count) return { ok: false, error: 'Trình duyệt không nhận cookie nào. Anh xuất lại cookie khi đang đăng nhập.' }
  return { ok: true, count, skipped }
}

export async function clearChatCookies(vendor: VendorId): Promise<boolean> {
  const ses = prepareSession(getVendor(vendor).partition)
  await ses.clearStorageData({ storages: ['cookies'] })
  await ses.cookies.flushStore()
  return true
}
