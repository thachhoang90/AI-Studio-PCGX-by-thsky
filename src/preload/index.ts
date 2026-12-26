import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { Ack, AppApi, GenerateInput, GenerateResult, SaveFileKind, SaveFileResult, StreamStart } from './api'
import type { TextItemInput } from '../shared/library'
import type { AppInfo } from '../shared/appInfo'
import type { ChatCommand, ChatViewState, CookieImportResult, PaneRect, VendorId } from '../shared/chat'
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
    onState: (listener) => listen<ChatViewState>('chat:state', listener),
    importCookies: (vendor: VendorId, text: string) => ipcRenderer.invoke('chat:importCookies', vendor, text) as Promise<CookieImportResult>,
    clearCookies: (vendor: VendorId) => ipcRenderer.invoke('chat:clearCookies', vendor) as Promise<boolean>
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
    streamStart: (id: string, target: StreamTarget, request: AskRequest) => ipcRenderer.invoke('ai:streamStart', id, target, request) as Promise<StreamStart>,
    streamStop: (id: string) => ipcRenderer.invoke('ai:streamStop', id) as Promise<boolean>,
    onStream: (listener) => listen<StreamEvent>('ai:stream', listener)
  },
  library: {
    state: () => ipcRenderer.invoke('library:state'),
    upsertText: (input: TextItemInput) => ipcRenderer.invoke('library:upsertText', input),
    remove: (ids: string[]) => ipcRenderer.invoke('library:remove', ids) as Promise<Ack>,
    setProject: (ids: string[], project: string) => ipcRenderer.invoke('library:setProject', ids, project) as Promise<Ack>,
    rename: (id: string, title: string) => ipcRenderer.invoke('library:rename', id, title) as Promise<Ack>,
    thumb: (id: string) => ipcRenderer.invoke('library:thumb', id) as Promise<string | null>,
    image: (id: string) => ipcRenderer.invoke('library:image', id) as Promise<string | null>,
    saveImageAs: (id: string) => ipcRenderer.invoke('library:saveImageAs', id) as Promise<Ack>,
    copyImage: (id: string) => ipcRenderer.invoke('library:copyImage', id) as Promise<boolean>,
    reveal: (id: string) => ipcRenderer.invoke('library:reveal', id) as Promise<boolean>,
    saveImage: (input) => ipcRenderer.invoke('library:saveImage', input)
  },
  projects: {
    create: (name: string) => ipcRenderer.invoke('project:create', name),
    rename: (id: string, name: string) => ipcRenderer.invoke('project:rename', id, name) as Promise<Ack>,
    remove: (id: string) => ipcRenderer.invoke('project:remove', id) as Promise<Ack>,
    setActive: (id: string) => ipcRenderer.invoke('project:setActive', id) as Promise<Ack>
  },
  images: {
    generate: (input: GenerateInput) => ipcRenderer.invoke('image:generate', input) as Promise<GenerateResult>
  },
  cost: {
    data: () => ipcRenderer.invoke('cost:data'),
    setPrice: (conn, model, price) => ipcRenderer.invoke('cost:setPrice', conn, model, price) as Promise<Ack>,
    clear: () => ipcRenderer.invoke('cost:clear') as Promise<Ack>
  },
  code: {
    rootDir: () => ipcRenderer.invoke('code:root'),
    list: () => ipcRenderer.invoke('code:list'),
    create: (name) => ipcRenderer.invoke('code:create', name),
    remove: (id) => ipcRenderer.invoke('code:remove', id),
    files: (id) => ipcRenderer.invoke('code:files', id),
    readAll: (id) => ipcRenderer.invoke('code:readAll', id),
    apply: (id, changes, note) => ipcRenderer.invoke('code:apply', id, changes, note),
    undo: (id) => ipcRenderer.invoke('code:undo', id),
    undoCount: (id) => ipcRenderer.invoke('code:undoCount', id),
    loadChat: (id) => ipcRenderer.invoke('code:loadChat', id),
    saveChat: (id, turns) => ipcRenderer.invoke('code:saveChat', id, turns),
    reveal: (id) => ipcRenderer.invoke('code:reveal', id)
  },
  novels: {
    list: () => ipcRenderer.invoke('novels:list'),
    load: (id) => ipcRenderer.invoke('novels:load', id),
    save: (novel) => ipcRenderer.invoke('novels:save', novel),
    remove: (id) => ipcRenderer.invoke('novels:remove', id)
  },
  fonts: {
    list: () => ipcRenderer.invoke('fonts:list'),
    add: (fileName, bytes) => ipcRenderer.invoke('fonts:add', fileName, bytes),
    update: (id, patch) => ipcRenderer.invoke('fonts:update', id, patch),
    remove: (id) => ipcRenderer.invoke('fonts:remove', id),
    data: (id) => ipcRenderer.invoke('fonts:data', id)
  },
  storage: {
    folders: () => ipcRenderer.invoke('storage:folders'),
    pick: (kind) => ipcRenderer.invoke('storage:pick', kind),
    apply: (kind, mode) => ipcRenderer.invoke('storage:apply', kind, mode),
    open: (kind) => ipcRenderer.invoke('storage:open', kind),
    scan: () => ipcRenderer.invoke('storage:scan'),
    clean: (ids) => ipcRenderer.invoke('storage:clean', ids)
  },
  files: {
    saveAs: (suggestedName: string, kind: SaveFileKind, bytes: Uint8Array) =>
      ipcRenderer.invoke('file:saveAs', suggestedName, kind, bytes) as Promise<SaveFileResult>
  },
  license: {
    status: () => ipcRenderer.invoke('license:status'),
    activate: (text: string) => ipcRenderer.invoke('license:activate', text),
    remove: () => ipcRenderer.invoke('license:remove')
  },
  admin: {
    status: () => ipcRenderer.invoke('admin:status'),
    create: (password: string) => ipcRenderer.invoke('admin:create', password),
    login: (password: string) => ipcRenderer.invoke('admin:login', password),
    logout: () => ipcRenderer.invoke('admin:logout'),
    issue: (input) => ipcRenderer.invoke('admin:issue', input),
    revoke: (id: string, revoked: boolean) => ipcRenderer.invoke('admin:revoke', id, revoked),
    exportBackup: () => ipcRenderer.invoke('admin:export'),
    importBackup: (password: string) => ipcRenderer.invoke('admin:import', password)
  },
  onShortcut: (listener) => listen<string>('shortcut:section', listener)
}

contextBridge.exposeInMainWorld('api', api)
