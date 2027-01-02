import { describe, expect, it } from 'vitest'
import { buildBatchRequest, estimateBatch, isQuotaError, parseBatchPrompts, quickPrompt, splitScenes } from './batch'

const SCRIPT = `# Ăn sáng 30 nghìn
Một dòng tóm tắt.
## Cảnh 1 (0:00 - 0:05)
- Hình: Cô gái tóc ngắn mở cửa quán phở buổi sáng
- Lời: Sáng nay ăn gì?
- Chữ trên màn hình: ĂN SÁNG 30K
## Cảnh 2 (0:05 - 0:12)
- **Hình:** Cận tô phở bốc khói
- Lời: Chỉ 30 nghìn
## Gợi ý tiêu đề
- Tiêu đề 1`

describe('tạo ảnh hàng loạt từ kịch bản', () => {
  it('tách cảnh theo khuôn kịch bản của app, bỏ phần gợi ý tiêu đề', () => {
    const s = splitScenes(SCRIPT)
    expect(s).toHaveLength(2)
    expect(s[0]).toMatchObject({
      no: 1,
      time: '0:00 - 0:05',
      visual: 'Cô gái tóc ngắn mở cửa quán phở buổi sáng',
      voice: 'Sáng nay ăn gì?',
      onscreen: 'ĂN SÁNG 30K'
    })
    expect(s[1]).toMatchObject({ no: 2, visual: 'Cận tô phở bốc khói' })
    expect(splitScenes('Cảnh 3: Trời mưa, phố vắng\nScene 4 - A cat on a roof').map((x) => [x.no, x.visual])).toEqual([
      [3, 'Trời mưa, phố vắng'],
      [4, 'A cat on a roof']
    ])
    expect(splitScenes('Không có cảnh nào ở đây')).toEqual([])
  })

  it('yêu cầu gửi AI có phong cách chung và chỉ kèm chữ khi bật', () => {
    const scenes = splitScenes(SCRIPT)
    const on = buildBatchRequest(scenes, { style: 'hoạt hình 2D', characters: 'cô gái tóc ngắn áo vàng', aspect: '9:16', withText: true })
    expect(on).toContain('Aspect ratio: 9:16')
    expect(on).toContain('On-screen text: ĂN SÁNG 30K')
    const off = buildBatchRequest(scenes, { style: '', characters: '', aspect: '9:16', withText: false })
    expect(off).not.toContain('ĂN SÁNG 30K')
    expect(quickPrompt(scenes[0]!, { style: 'hoạt hình 2D', characters: '', aspect: '9:16', withText: false })).toContain('vertical 9:16')
  })

  it('đọc prompt trả về, chỉ nhận cảnh đã gửi, không trùng', () => {
    const r = parseBatchPrompts(
      '```json\n{"scenes":[{"no":1,"prompt":"A","prompt_vi":"a"},{"no":1,"prompt":"B"},{"no":9,"prompt":"C"},{"no":"2","prompt":"D"}]}\n```',
      [1, 2]
    )
    expect(r).toEqual([
      { no: 1, prompt: 'A', promptVi: 'a' },
      { no: 2, prompt: 'D', promptVi: '' }
    ])
  })

  it('ước tính chi phí theo giá mỗi ảnh, nhận ra lỗi hết hạn mức', () => {
    const prices = { 'google|gemini-3.1-flash-image': { input: 0, output: 0, image: 0.04, source: 'manual' as const } }
    expect(estimateBatch(6, 2, prices, 'gemini-3.1-flash-image')).toEqual({ images: 12, calls: 12, perImage: 0.04, total: 0.48 })
    expect(estimateBatch(6, 1, {}, 'gemini-3-pro-image').total).toBeNull()
    expect(isQuotaError('Google (Gemini) báo gửi quá nhiều hoặc hết lượt. Bên đó ghi: RESOURCE_EXHAUSTED')).toBe(true)
    expect(isQuotaError('Prompt bị từ chối')).toBe(false)
  })
})
