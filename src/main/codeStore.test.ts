import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm, symlink, writeFile, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { CodeStore } from './codeStore'

let dir = ''
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'ai-studio-code-'))
})
afterEach(async () => {
  await rm(dir, { recursive: true, force: true })
})

describe('dự án code trên máy', () => {
  it('tạo dự án, ghi file, hoàn tác về trước lần sửa', async () => {
    const s = new CodeStore(join(dir, 'Code'))
    const c = await s.create('Trang đăng ký')
    if (!c.ok) throw new Error(c.error)
    expect(c.project.id).toBe('trang-dang-ky')
    const id = c.project.id
    await s.apply(id, [{ path: 'index.html', content: 'v1' }], 'tạo')
    await s.apply(id, [{ path: 'index.html', content: 'v2' }, { path: 'css/style.css', content: 'x' }], 'sửa')
    expect((await s.readAll(id)).map((f) => f.path)).toEqual(['css/style.css', 'index.html'])
    expect(await s.undoCount(id)).toBe(2)
    const u = await s.undo(id)
    expect(u).toMatchObject({ ok: true, undo: 1, note: 'sửa' })
    expect(await readFile(join(dir, 'Code', id, 'index.html'), 'utf8')).toBe('v1')
    expect(existsSync(join(dir, 'Code', id, 'css/style.css'))).toBe(false)
    expect((await s.list()).map((p) => p.name)).toEqual(['Trang đăng ký'])
  })

  it('từ chối đường dẫn ra ngoài, đuôi lạ, lối tắt', async () => {
    const s = new CodeStore(join(dir, 'Code'))
    const c = await s.create('A')
    if (!c.ok) throw new Error(c.error)
    expect((await s.apply(c.project.id, [{ path: '../x.html', content: 'x' }], '')).ok).toBe(false)
    expect((await s.apply(c.project.id, [{ path: 'a.exe', content: 'x' }], '')).ok).toBe(false)
    await mkdir(join(dir, 'ngoai'))
    await symlink(join(dir, 'ngoai'), join(dir, 'Code', c.project.id, 'lien'))
    expect((await s.apply(c.project.id, [{ path: 'lien/x.html', content: 'x' }], '')).ok).toBe(false)
    expect(existsSync(join(dir, 'ngoai', 'x.html'))).toBe(false)
  })

  it('không xóa thư mục không do app tạo, lưu được trò chuyện', async () => {
    const s = new CodeStore(join(dir, 'Code'))
    await mkdir(join(dir, 'Code', 'khac'), { recursive: true })
    await writeFile(join(dir, 'Code', 'khac', 'a.txt'), 'x')
    expect((await s.remove('khac')).ok).toBe(false)
    expect(existsSync(join(dir, 'Code', 'khac', 'a.txt'))).toBe(true)
    const c = await s.create('B')
    if (!c.ok) throw new Error(c.error)
    await s.saveChat(c.project.id, [{ role: 'user', text: 'Làm trang', at: 1 }])
    expect(await s.loadChat(c.project.id)).toEqual([{ role: 'user', text: 'Làm trang', at: 1 }])
  })
})
