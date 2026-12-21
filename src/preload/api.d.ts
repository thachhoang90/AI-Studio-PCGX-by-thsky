import type { AppInfo } from '../shared/appInfo'
import type { ChatCommand, ChatViewState, PaneRect, VendorId } from '../shared/chat'
import type { AddRelayResult, AiAck, AiStatus, AiTask, AskRequest, AskResult, RelayInput, StreamEvent, StreamTarget, TestResult } from '../shared/ai'

export type StreamStart = { ok: true; model: string; conn: string } | { ok: false; error: string }
export type SaveFileKind = 'docx' | 'md' | 'txt'
export type SaveFileResult = { ok: true; path: string } | { ok: false; canceled?: boolean; error?: string }

/** Cầu nối từ giao diện sang tiến trình chính của Electron. Bản web không có. */
export interface AppApi {
  getInfo: () => Promise<AppInfo>
  chat: {
    setLayout: (rects: PaneRect[]) => void
    command: (vendor: VendorId, cmd: ChatCommand) => Promise<void>
    getStates: () => Promise<ChatViewState[]>
    onState: (listener: (state: ChatViewState) => void) => () => void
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
  files: {
    /** Hỏi nơi lưu rồi ghi file (kịch bản .docx, .md, .txt). */
    saveAs: (suggestedName: string, kind: SaveFileKind, bytes: Uint8Array) => Promise<SaveFileResult>
  }
  /** Ctrl+1..6 bấm khi con trỏ đang ở trong khung chat. */
  onShortcut: (listener: (key: string) => void) => () => void
}

declare global {
  interface Window {
    api?: AppApi
  }
}
