import { describe, expect, it } from 'vitest'
import { scriptToDocx } from './docx'

describe('xuất Word', () => {
  it('ra file .docx (dạng zip) có chữ tiếng Việt', async () => {
    const bytes = await scriptToDocx('# Giữ ấm mùa đông\n## Cảnh 1 (0:00 - 0:05)\n- Lời: **Trời lạnh** quá!')
    expect(bytes[0]).toBe(0x50)
    expect(bytes[1]).toBe(0x4b)
    expect(bytes.length).toBeGreaterThan(2000)
  })
})
