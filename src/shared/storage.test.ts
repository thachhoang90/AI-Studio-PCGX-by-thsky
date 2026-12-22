import { describe, expect, it } from 'vitest'
import { formatBytes, isInside, orphanFiles, resolveTarget } from './storage'

const join = (a: string, b: string): string => `${a}/${b}`

describe('thư mục lưu và dọn dung lượng', () => {
  it('chọn thư mục đang có file khác thì tạo thư mục con riêng', () => {
    expect(resolveTarget('D:/Data', 'library', true, false, join)).toBe('D:/Data')
    expect(resolveTarget('D:/Data', 'library', false, true, join)).toBe('D:/Data')
    expect(resolveTarget('D:/Data', 'library', false, false, join)).toBe('D:/Data/AI Studio PCGX - Thu vien')
    expect(resolveTarget('D:/Data', 'code', false, false, join)).toBe('D:/Data/AI Studio PCGX - Code')
    expect(resolveTarget('D:/Data', 'exports', false, false, join)).toBe('D:/Data')
  })

  it('nhận ra thư mục nằm trong thư mục khác', () => {
    expect(isInside('C:\\A\\B', 'c:/a')).toBe(true)
    expect(isInside('C:/A', 'C:/A/')).toBe(true)
    expect(isInside('C:/AB', 'C:/A')).toBe(false)
  })

  it('tìm ảnh thừa và hiện dung lượng dễ đọc', () => {
    expect(orphanFiles(['a.png', 'b.png'], new Set(['a.png']))).toEqual(['b.png'])
    expect(formatBytes(0)).toBe('0 KB')
    expect(formatBytes(1536)).toBe('2 KB')
    expect(formatBytes(5 * 1024 * 1024)).toBe('5,0 MB')
  })
})
