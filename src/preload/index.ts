import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { AppApi, SaveFileKind, SaveFileResult, StreamStart } from './api'
import type { AppInfo } from '../shared/appInfo'
import type { ChatCommand, ChatViewState, PaneRect, VendorId } from '../shared/chat'
import type { AddRelayResult, AiAck, AiStatus, AiTask, AskRequest, AskResult, RelayInput, StreamEvent, StreamTarget, TestResult } from '../shared/ai'

function listen<T>(channel: string, listener: (value: T) => void): () => void {
  const handler = (_event: IpcRendererEvent, value: T): void => listener(value)
  ipcRenderer.on(channel, handler)
  return () => {
    ipcRenderer.removeListener(channel, handler)
  }
}

const api: AppApi = {
  getInfo: () => ipcRenderer.invoke('app:info') as Promise<AppInfo>,
  chat: {
    setLayout: (rects: PaneRect[]) => ipcRenderer.send('chat:layout', rects),
    command: (vendor: VendorId, cmd: ChatCommand) => ipcRenderer.invoke('chat:command', vendor, cmd) as Promise<void>,
    getStates: () => ipcRenderer.invoke('chat:states') as Promise<ChatViewState[]>,
    onState: (listener) => listen<ChatViewState>('chat:state', listener)
  },
  clipboard: {
    writeText: (text: string) => ipcRenderer.invoke('clipboard:write', text) as Promise<boolean>,
    readText: () => ipcRenderer.invoke('clipboard:read') as Promise<string>
  },
  ai: {
    status: () => ipcRenderer.invoke('ai:status') as Promise<AiStatus | null>,
    setKey: (conn: string, key: string) => ipcRenderer.invoke('ai:setKey', conn, key) as Promise<AiAck>,
    clearKey: (conn: string) => ipcRenderer.invoke('ai:clearKey', conn) as Promise<AiAck>,
    test: (conn: string) => ipcRenderer.invoke('ai:test', conn) as Promise<TestResult>,
    addRelay: (input: RelayInput) => ipcRenderer.invoke('ai:addRelay', input) as Promise<AddRelayResult>,
    updateRelay: (id: string, input) => ipcRenderer.invoke('ai:updateRelay', id, input) as Promise<AiAck>,
    removeRelay: (id: string) => ipcRenderer.invoke('ai:removeRelay', id) as Promise<AiAck>,
    setTask: (task: AiTask, conn: string, model: string) => ipcRenderer.invoke('ai:setTask', task, conn, model) as Promise<AiAck>,
    quickAsk: (task: AiTask, prompt: string) => ipcRenderer.invoke('ai:quickAsk', task, prompt) as Promise<AskResult>,
    streamStart: (id: string, target: StreamTarget, request: AskRequest) =>
      ipcRenderer.invoke('ai:streamStart', id, target, request) as Promise<StreamStart>,
    streamStop: (id: string) => ipcRenderer.invoke('ai:streamStop', id) as Promise<boolean>,
    onStream: (listener) => listen<StreamEvent>('ai:stream', listener)
  },
  files: {
    saveAs: (suggestedName: string, kind: SaveFileKind, bytes: Uint8Array) =>
      ipcRenderer.invoke('file:saveAs', suggestedName, kind, bytes) as Promise<SaveFileResult>
  },
  onShortcut: (listener) => listen<string>('shortcut:section', listener)
}

contextBridge.exposeInMainWorld('api', api)
