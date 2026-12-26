import type { AppInfo } from '../shared/appInfo'
import type { AdminResult, AdminStatus, IssuedKey, LicenseStatus } from '../shared/license'
import type { ChatCommand, ChatViewState, CookieImportResult, PaneRect, VendorId } from '../shared/chat'
import type { AddRelayResult, AiAck, AiStatus, AiTask, AskRequest, AskResult, RelayInput, StreamEvent, StreamTarget, TestResult } from '../shared/ai'

import type { LedgerEntry, ModelPrice, PriceTable } from '../shared/cost'
import type { FontAck, FontAddResult, FontEntry, FontPatch } from '../shared/fonts'
import type { Novel, NovelMeta } from '../shared/novel'
import type { LibraryItem, LibraryState, Project, TextItemInput } from '../shared/library'
import type { AskImage } from '../shared/ai'

import type { CodeApi } from '../shared/codeProject'
import type { CleanGroupId, CleanResult, FolderInfo, FolderKind, FolderPick, MoveMode, StorageReport } from '../shared/storage'

export type Ack = { ok: true } | { ok: false; error: string }
export type GenerateResult = { ok: true; items: LibraryItem[]; errors: string[] } | { ok: false; error: string }
export interface GenerateInput {
  model: string
  prompt: string
  aspect: string
  count: number
  refs: AskImage[]
}
export type StreamStart = { ok: true; model: string; conn: string } | { ok: false; error: string }
export type SaveFileKind = 'docx' | 'md' | 'txt' | 'zip' | 'png' | 'svg'
export type SaveFileResult = { ok: true; path: string } | { ok: false; canceled?: boolean; error?: string }

export type VaultState = 'none' | 'locked' | 'open'

/** Chỉ bản web có: két khóa có mật khẩu và địa chỉ chuyển tiếp. */
export interface WebExtras {
  vaultState: () => Promise<VaultState>
  createVault: (passphrase: string) => Promise<AiAck>
  unlock: (passphrase: string) => Promise<AiAck>
  lock: () => void
  resetVault: () => Promise<void>
  getCorsProxy: () => string
  setCorsProxy: (url: string) => AiAck
}

/** Cầu nối từ giao diện sang tiến trình chính của Electron. Bản web dựng cùng bộ lệnh này ngay trong trình duyệt (có thêm web). */
export interface AppApi {
  web?: WebExtras
  getInfo: () => Promise<AppInfo>
  chat: {
    setLayout: (rects: PaneRect[]) => void
    command: (vendor: VendorId, cmd: ChatCommand) => Promise<void>
    getStates: () => Promise<ChatViewState[]>
    onState: (listener: (state: ChatViewState) => void) => () => void
    /** Bản 1.2.4: đăng nhập bằng cookie dán vào (chỉ app Windows). */
    importCookies: (vendor: VendorId, text: string) => Promise<CookieImportResult>
    clearCookies: (vendor: VendorId) => Promise<boolean>
  }
  clipboard: {
    writeText: (text: string) => Promise<boolean>
    readText: () => Promise<string>
  }
  ai: {
    status: () => Promise<AiStatus | null>
    setKey: (conn: string, key: string) => Promise<AiAck>
    clearKey: (conn: string) => Promise<AiAck>
    test: (conn: string) => Promise<TestResult>
    addRelay: (input: RelayInput) => Promise<AddRelayResult>
    updateRelay: (id: string, input: Omit<RelayInput, 'name'>) => Promise<AiAck>
    removeRelay: (id: string) => Promise<AiAck>
    setTask: (task: AiTask, conn: string, model: string) => Promise<AiAck>
    quickAsk: (task: AiTask, prompt: string) => Promise<AskResult>
    streamStart: (id: string, target: StreamTarget, request: AskRequest) => Promise<StreamStart>
    streamStop: (id: string) => Promise<boolean>
    onStream: (listener: (event: StreamEvent) => void) => () => void
  }
  library: {
    state: () => Promise<LibraryState | null>
    upsertText: (input: TextItemInput) => Promise<{ ok: true; item: LibraryItem } | { ok: false; error: string }>
    remove: (ids: string[]) => Promise<Ack>
    setProject: (ids: string[], project: string) => Promise<Ack>
    rename: (id: string, title: string) => Promise<Ack>
    thumb: (id: string) => Promise<string | null>
    image: (id: string) => Promise<string | null>
    saveImageAs: (id: string) => Promise<Ack>
    copyImage: (id: string) => Promise<boolean>
    reveal: (id: string) => Promise<boolean>
    /** Lưu ảnh PNG do app vẽ (Vẽ bằng mã, bản 1.2.3) vào Thư viện. */
    saveImage: (input: {
      png: Uint8Array
      text: string
      model: string
      aspect: string
    }) => Promise<{ ok: true; item: LibraryItem } | { ok: false; error: string }>
  }
  projects: {
    create: (name: string) => Promise<{ ok: true; project: Project } | { ok: false; error: string }>
    rename: (id: string, name: string) => Promise<Ack>
    remove: (id: string) => Promise<Ack>
    setActive: (id: string) => Promise<Ack>
  }
  images: {
    generate: (input: GenerateInput) => Promise<GenerateResult>
  }
  cost: {
    data: () => Promise<{ entries: LedgerEntry[]; prices: PriceTable } | null>
    setPrice: (conn: string, model: string, price: Omit<ModelPrice, 'source'> | null) => Promise<Ack>
    clear: () => Promise<Ack>
  }
  code: CodeApi
  /** Viết tiểu thuyết (bản 1.2.2): mỗi truyện lưu riêng. */
  novels: {
    list: () => Promise<NovelMeta[]>
    load: (id: string) => Promise<Novel | null>
    save: (novel: Novel) => Promise<FontAck>
    remove: (id: string) => Promise<FontAck>
  }
  /** Font chữ quy định cho tab Thiết kế (bản 1.2.2). */
  fonts: {
    list: () => Promise<FontEntry[]>
    add: (fileName: string, bytes: Uint8Array) => Promise<FontAddResult>
    update: (id: string, patch: FontPatch) => Promise<FontAck>
    remove: (id: string) => Promise<FontAck>
    data: (id: string) => Promise<Uint8Array | null>
  }
  /** Thư mục lưu (chỉ app Windows) và dọn dung lượng (cả hai bản). */
  storage: {
    folders?: () => Promise<FolderInfo[]>
    pick?: (kind: FolderKind) => Promise<FolderPick>
    apply?: (kind: FolderKind, mode: MoveMode) => Promise<{ ok: true; moved: string } | { ok: false; error: string }>
    open?: (kind: FolderKind) => Promise<boolean>
    scan: () => Promise<StorageReport | null>
    clean: (ids: CleanGroupId[]) => Promise<CleanResult>
  }
  files: {
    /** Hỏi nơi lưu rồi ghi file (kịch bản .docx, .md, .txt). */
    saveAs: (suggestedName: string, kind: SaveFileKind, bytes: Uint8Array) => Promise<SaveFileResult>
  }
  /** Bản 1.2.6: khóa bản quyền của người dùng. */
  license: {
    status: () => Promise<LicenseStatus>
    activate: (text: string) => Promise<AdminResult<{ status: LicenseStatus }>>
    remove: () => Promise<boolean>
  }
  /** Bản 1.2.6: tài khoản quản trị cấp khóa (chỉ app Windows). */
  admin: {
    status: () => Promise<AdminStatus>
    create: (password: string) => Promise<AdminResult>
    login: (password: string) => Promise<AdminResult>
    logout: () => Promise<boolean>
    issue: (input: { ten: string; han: string; ghi_chu: string }) => Promise<AdminResult<{ key: IssuedKey }>>
    revoke: (id: string, revoked: boolean) => Promise<AdminResult>
    exportBackup: () => Promise<AdminResult<{ canceled?: boolean }>>
    importBackup: (password: string) => Promise<AdminResult<{ canceled?: boolean }>>
  }
  /** Ctrl+1..9 bấm khi con trỏ đang ở trong khung chat. */
  onShortcut: (listener: (key: string) => void) => () => void
}

declare global {
  interface Window {
    api?: AppApi
  }
}
