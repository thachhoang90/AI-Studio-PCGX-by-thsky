import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { dirSize, hasOurData, moveCode, moveLibrary, tmpFiles } from './storageFs'

let dir = ''
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'ai-studio-luu-'))
})
afterEach(async () => {
  await rm(dir, { recursive: true, force: true })
})

describe('chuyển thư mục lưu', () => {
  it('chuyển Thư viện đủ file và ảnh, xóa ở chỗ cũ', async () => {
    const from = join(dir, 'cu')
    const to = join(dir, 'moi')
    await mkdir(join(from, 'anh'), { recursive: true })
    await writeFile(join(from, 'thu-vien.json'), '{"items":[]}')
    await writeFile(join(from, 'anh', 'anh-1.png'), 'png')
    await moveLibrary(from, to)
    expect(await readFile(join(to, 'thu-vien.json'), 'utf8')).toBe('{"items":[]}')
    expect(existsSync(join(to, 'anh', 'anh-1.png'))).toBe(true)
    expect(existsSync(from)).toBe(false)
    expect(await hasOurData('library', to)).toBe(true)
  })

  it('chỉ chuyển thư mục dự án do app tạo, trùng tên thì thêm số', async () => {
    const from = join(dir, 'code-cu')
    const to = join(dir, 'code-moi')
    await mkdir(join(from, 'trang-a', '.ai-studio'), { recursive: true })
    await writeFile(join(from, 'trang-a', '.ai-studio', 'du-an.json'), '{"name":"A"}')
    await writeFile(join(from, 'trang-a', 'index.html'), 'a')
    await mkdir(join(from, 'cua-anh'), { recursive: true })
    await writeFile(join(from, 'cua-anh', 'x.txt'), 'x')
    await mkdir(join(to, 'trang-a'), { recursive: true })
    expect(await moveCode(from, to)).toBe(1)
    expect(existsSync(join(to, 'trang-a-2', 'index.html'))).toBe(true)
    expect(existsSync(join(from, 'cua-anh', 'x.txt'))).toBe(true)
  })

  it('đo dung lượng và tìm tệp tạm', async () => {
    await writeFile(join(dir, 'a.json.tmp'), '12345')
    await writeFile(join(dir, 'b.json'), '123')
    expect(await dirSize(dir)).toBe(8)
    expect(await tmpFiles([dir, join(dir, 'khong-co')])).toEqual([join(dir, 'a.json.tmp')])
  })
})
