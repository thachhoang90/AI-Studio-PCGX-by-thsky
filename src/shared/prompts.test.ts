import { describe, expect, it } from 'vitest'
import { PROMPT_TEMPLATES, WORKSPACE_IDS, fillTemplate, templatesFor } from './prompts'

describe('mẫu prompt', () => {
  it('mỗi tab có mẫu, mã mẫu không trùng', () => {
    for (const w of WORKSPACE_IDS) expect(templatesFor(w).length).toBeGreaterThan(0)
    expect(new Set(PROMPT_TEMPLATES.map((t) => t.id)).size).toBe(PROMPT_TEMPLATES.length)
  })

  it('mọi chỗ trống trong mẫu đều có ô tương ứng', () => {
    for (const t of PROMPT_TEMPLATES) {
      const keys = [...t.body.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1])
      for (const k of keys) expect(t.fields.some((f) => f.key === k)).toBe(true)
      expect(fillTemplate(t, {})).not.toMatch(/\{\{\w+\}\}/)
    }
  })

  it('ô để trống thì dùng chữ gợi ý', () => {
    const t = templatesFor('tao-anh')[0]!
    expect(fillTemplate(t, { mo_ta: 'con mèo' })).toContain('con mèo')
  })
})
