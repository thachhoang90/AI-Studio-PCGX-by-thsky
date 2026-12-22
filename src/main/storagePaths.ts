import { app } from 'electron'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { isFolderKind, type FolderKind } from '../shared/storage'
import { writeJsonAtomic } from './jsonFile'

// Thư mục lưu anh chọn trong Cài đặt (bản 1.0.1). File cấu hình nằm cố định trong thư mục dữ liệu của app,
// khóa API cũng ở lại đó vì được mã hóa gắn với máy này.

type Config = Partial<Record<FolderKind, string>>

let config: Config | null = null

function file(): string {
  return join(app.getPath('userData'), 'vi-tri-luu.json')
}

function load(): Config {
  if (config) return config
  try {
    const raw = JSON.parse(readFileSync(file(), 'utf8')) as Record<string, unknown>
    config = {}
    for (const [k, v] of Object.entries(raw)) if (isFolderKind(k) && typeof v === 'string' && v.length > 2 && v.length < 400) config[k] = v
  } catch {
    config = {}
  }
  return config
}

export function defaultFolder(kind: FolderKind): string {
  if (kind === 'library') return join(app.getPath('userData'), 'thu-vien')
  if (kind === 'code') return join(app.getPath('documents'), 'AI Studio PCGX', 'Code')
  return app.getPath('documents')
}

export function folderOf(kind: FolderKind): string {
  return load()[kind] ?? defaultFolder(kind)
}

export function isDefaultFolder(kind: FolderKind): boolean {
  return load()[kind] === undefined
}

export async function setFolder(kind: FolderKind, path: string | null): Promise<void> {
  const next = { ...load() }
  if (path === null || path === defaultFolder(kind)) delete next[kind]
  else next[kind] = path
  config = next
  await writeJsonAtomic(file(), next)
}
