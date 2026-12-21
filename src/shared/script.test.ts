import { describe, expect, it } from 'vitest'
import { buildEditPrompt, buildScriptPrompt, emptyBrief, parseInline, scriptTitle, scriptToBlocks, wordStats } from './script'

describe('kịch bản', () => {
  it('ghép yêu cầu, dùng độ dài mặc định khi để trống', () => {
    const p = buildScriptPrompt({ ...emptyBrief(), topic: 'Giữ ấm mùa đông' })
    expect(p).toContain('Chủ đề: Giữ ấm mùa đông')
    expect(p).toContain('khoảng 60 giây')
    expect(p).not.toContain('Người xem')
  })

  it('yêu cầu sửa đòi bản đầy đủ', () => {
    expect(buildEditPrompt('rút còn 45 giây')).toContain('TOÀN BỘ')
  })

  it('lấy tên kịch bản', () => {
    expect(scriptTitle('# **Giữ ấm** mùa đông\nabc')).toBe('Giữ ấm mùa đông')
    expect(scriptTitle('không có tiêu đề', 'Chủ đề')).toBe('Chủ đề')
  })

  it('tách thành đoạn để xuất Word', () => {
    const blocks = scriptToBlocks('# Tên\n\n## Cảnh 1 (0:00 - 0:05)\n- Hình: **cận cảnh** tay\n1. Một\nLời dẫn\n```\n---')
    expect(blocks.map((b) => b.type)).toEqual(['title', 'heading', 'bullet', 'bullet', 'paragraph'])
    expect(parseInline('a **b** *c*')).toEqual([{ text: 'a ' }, { text: 'b', bold: true }, { text: ' ' }, { text: 'c', italic: true }])
  })

  it('đếm chữ, bỏ dòng tiêu đề', () => {
    expect(wordStats('# Tên dài\nmột hai ba').words).toBe(3)
  })
})
