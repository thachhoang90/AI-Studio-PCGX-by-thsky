import { cp, mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { FolderKind } from '../shared/storage'

// Việc với file cho Thư mục lưu và dọn dung lượng. Không dùng Electron để chạy được bài thử tự động.

export async function dirSize(dir: string, depth = 0): Promise<number> {
  if (depth > 8) return 0
  let total = 0
  let entries
  try {
    entries = await readdir(dir, { withFileTypes: true })
  } catch {
    return 0
  }
  for (const e of entries) {
    const p = join(dir, e.name)
    try {
      if (e.isSymbolicLink()) continue
      if (e.isDirectory()) total += await dirSize(p, depth + 1)
      else if (e.isFile()) total += (await stat(p)).size
    } catch {
      // File đang bị khóa hay vừa bị xóa: bỏ qua.
    }
  }
  return total
}

export async function sizeOf(path: string): Promise<number> {
  try {
    return (await stat(path)).size
  } catch {
    return 0
  }
}

export async function isEmptyDir(dir: string): Promise<boolean> {
  try {
    return (await readdir(dir)).length === 0
  } catch {
    return true
  }
}

export async function exists(path: string): Promise<boolean> {
  try {
    await stat(path)
    return true
  } catch {
    return false
  }
}

export async function hasOurData(kind: FolderKind, dir: string): Promise<boolean> {
  if (kind === 'library') return exists(join(dir, 'thu-vien.json'))
  if (kind === 'code') {
    try {
      for (const e of await readdir(dir, { withFileTypes: true })) if (e.isDirectory() && (await exists(join(dir, e.name, '.ai-studio', 'du-an.json')))) return true
    } catch {
      return false
    }
  }
  return false
}

/** Ghi thử một file nhỏ để biết thư mục có ghi được không. */
export async function writable(dir: string): Promise<boolean> {
  try {
    await mkdir(dir, { recursive: true })
    const probe = join(dir, `.thu-ghi-${process.pid}`)
    await writeFile(probe, 'ok')
    await rm(probe, { force: true })
    return true
  } catch {
    return false
  }
}

/** Chuyển dữ liệu Thư viện: chép thu-vien.json và thư mục ảnh sang chỗ mới, kiểm đủ rồi mới xóa ở chỗ cũ. */
export async function moveLibrary(from: string, to: string): Promise<void> {
  await mkdir(to, { recursive: true })
  if (await exists(join(from, 'thu-vien.json'))) await cp(join(from, 'thu-vien.json'), join(to, 'thu-vien.json'))
  if (await exists(join(from, 'anh'))) {
    await cp(join(from, 'anh'), join(to, 'anh'), { recursive: true, errorOnExist: false, force: true })
    const a = (await readdir(join(from, 'anh'))).length
    const b = (await readdir(join(to, 'anh'))).length
    if (b < a) throw new Error('Chép ảnh sang thư mục mới chưa đủ, dữ liệu cũ vẫn giữ nguyên.')
  }
  // Tiểu thuyết (bản 1.2.2) nằm trong thư mục Thư viện, chuyển cùng.
  if (await exists(join(from, 'tieu-thuyet'))) {
    await cp(join(from, 'tieu-thuyet'), join(to, 'tieu-thuyet'), { recursive: true, errorOnExist: false, force: true })
    const a = (await readdir(join(from, 'tieu-thuyet'))).length
    const b = (await readdir(join(to, 'tieu-thuyet'))).length
    if (b < a) throw new Error('Chép tiểu thuyết sang thư mục mới chưa đủ, dữ liệu cũ vẫn giữ nguyên.')
  }
  await rm(join(from, 'anh'), { recursive: true, force: true })
  await rm(join(from, 'tieu-thuyet'), { recursive: true, force: true })
  await rm(join(from, 'thu-vien.json'), { force: true })
  if (await isEmptyDir(from)) await rm(from, { recursive: true, force: true })
}

/** Chuyển các dự án code (chỉ thư mục do app tạo). Trùng tên ở chỗ mới thì thêm số. */
export async function moveCode(from: string, to: string): Promise<number> {
  await mkdir(to, { recursive: true })
  let moved = 0
  let entries
  try {
    entries = await readdir(from, { withFileTypes: true })
  } catch {
    return 0
  }
  for (const e of entries) {
    if (!e.isDirectory() || !(await exists(join(from, e.name, '.ai-studio', 'du-an.json')))) continue
    let name = e.name
    for (let n = 2; await exists(join(to, name)); n++) name = `${e.name}-${n}`
    await cp(join(from, e.name), join(to, name), { recursive: true })
    await rm(join(from, e.name), { recursive: true, force: true })
    moved++
  }
  if (await isEmptyDir(from)) await rm(from, { recursive: true, force: true })
  return moved
}

export async function tmpFiles(dirs: string[]): Promise<string[]> {
  const out: string[] = []
  for (const d of dirs) {
    try {
      for (const e of await readdir(d, { withFileTypes: true })) if (e.isFile() && e.name.endsWith('.tmp')) out.push(join(d, e.name))
    } catch {
      // Thư mục chưa có.
    }
  }
  return out
}

