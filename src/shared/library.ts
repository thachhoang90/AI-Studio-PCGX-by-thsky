// Thư viện và dự án (giai đoạn 3): mọi thứ anh đã làm, lưu trên máy, gom theo dự án.

export type LibraryKind = 'image' | 'script' | 'prompt' | 'inbox'

export const LIBRARY_KINDS: readonly { id: LibraryKind; label: string }[] = [
  { id: 'image', label: 'Ảnh' },
  { id: 'script', label: 'Kịch bản' },
  { id: 'prompt', label: 'Prompt' },
  { id: 'inbox', label: 'Hộp nhận' }
]

export interface LibraryItem {
  id: string
  kind: LibraryKind
  title: string
  /** Mã dự án, rỗng nếu chưa gom. */
  project: string
  createdAt: number
  updatedAt: number
  model: string
  /** Chữ của kịch bản, prompt hay nội dung Hộp nhận. Ảnh thì là prompt đã dùng. */
  text: string
  /** Ảnh: tên file trong thư mục Thư viện. */
  file?: string
  /** Ảnh: khổ ảnh. */
  aspect?: string
  /** Mã của nguồn (kịch bản, kết quả chuẩn hoá) để cập nhật thay vì thêm trùng. */
  sourceId?: string
}

export interface Project {
  id: string
  name: string
  createdAt: number
}

export interface LibraryState {
  items: LibraryItem[]
  projects: Project[]
  activeProject: string
}

export const LIBRARY_MAX = 5000
export const PROJECTS_MAX = 200
export const TEXT_ITEM_MAX = 200_000

export interface TextItemInput {
  kind: Exclude<LibraryKind, 'image'>
  title: string
  text: string
  model: string
  sourceId?: string
}

function asObject(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null
}

export function isLibraryKind(v: unknown): v is LibraryKind {
  return v === 'image' || v === 'script' || v === 'prompt' || v === 'inbox'
}

const ID = /^[a-z0-9-]{3,60}$/
export const IMAGE_FILE = /^anh-[a-z0-9-]{3,60}\.(png|jpg|webp)$/

export function cleanTitle(v: unknown): string {
  return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 120) : ''
}

export function cleanItem(v: unknown): LibraryItem | null {
  const o = asObject(v)
  if (!o || typeof o['id'] !== 'string' || !ID.test(o['id']) || !isLibraryKind(o['kind'])) return null
  const text = typeof o['text'] === 'string' ? o['text'].slice(0, TEXT_ITEM_MAX) : ''
  const file = typeof o['file'] === 'string' && IMAGE_FILE.test(o['file']) ? o['file'] : undefined
  if (o['kind'] === 'image' && !file) return null
  return {
    id: o['id'],
    kind: o['kind'],
    title: cleanTitle(o['title']) || 'Chưa đặt tên',
    project: typeof o['project'] === 'string' && ID.test(o['project']) ? o['project'] : '',
    createdAt: typeof o['createdAt'] === 'number' ? o['createdAt'] : 0,
    updatedAt: typeof o['updatedAt'] === 'number' ? o['updatedAt'] : 0,
    model: typeof o['model'] === 'string' ? o['model'].slice(0, 120) : '',
    text,
    ...(file ? { file } : {}),
    ...(typeof o['aspect'] === 'string' && /^\d{1,2}:\d{1,2}$/.test(o['aspect']) ? { aspect: o['aspect'] } : {}),
    ...(typeof o['sourceId'] === 'string' && ID.test(o['sourceId']) ? { sourceId: o['sourceId'] } : {})
  }
}

export function cleanProject(v: unknown): Project | null {
  const o = asObject(v)
  if (!o || typeof o['id'] !== 'string' || !ID.test(o['id'])) return null
  const name = cleanTitle(o['name'])
  if (!name) return null
  return { id: o['id'], name, createdAt: typeof o['createdAt'] === 'number' ? o['createdAt'] : 0 }
}

export function cleanLibrary(v: unknown): LibraryState {
  const o = asObject(v) ?? {}
  const projects: Project[] = []
  for (const p of Array.isArray(o['projects']) ? o['projects'] : []) {
    const c = cleanProject(p)
    if (c && !projects.some((x) => x.id === c.id) && projects.length < PROJECTS_MAX) projects.push(c)
  }
  const ids = new Set(projects.map((p) => p.id))
  const items: LibraryItem[] = []
  const seen = new Set<string>()
  for (const it of Array.isArray(o['items']) ? o['items'] : []) {
    const c = cleanItem(it)
    if (!c || seen.has(c.id)) continue
    seen.add(c.id)
    if (c.project && !ids.has(c.project)) c.project = ''
    items.push(c)
    if (items.length >= LIBRARY_MAX) break
  }
  const active = typeof o['activeProject'] === 'string' && ids.has(o['activeProject']) ? o['activeProject'] : ''
  return { items, projects, activeProject: active }
}

/** Lọc Thư viện theo loại, dự án và chữ anh gõ (không phân biệt dấu). */
export function filterItems(items: readonly LibraryItem[], opts: { kind?: LibraryKind | ''; project?: string; query?: string }): LibraryItem[] {
  const fold = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase()
  const q = fold(opts.query?.trim() ?? '')
  return items
    .filter((i) => !opts.kind || i.kind === opts.kind)
    .filter((i) => opts.project === undefined || opts.project === '*' || i.project === opts.project)
    .filter((i) => !q || fold(`${i.title} ${i.text} ${i.model}`).includes(q))
    .sort((a, b) => b.updatedAt - a.updatedAt)
}
