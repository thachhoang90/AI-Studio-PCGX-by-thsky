import { describe, expect, it } from 'vitest'
import { assemblePrompt, buildStandardizeRequest, emptyParts, parseStandardized } from './promptTool'

describe('chuẩn hoá prompt', () => {
  it('đọc JSON có rào ```json', () => {
    const r = parseStandardized(
      '```json\n{"prompt":"A girl cycling","prompt_vi":"Cô gái đạp xe","parts":{"subject":"a girl","lighting":"soft"},"variants":[{"label":"Điện ảnh","prompt":"Cinematic"}],"notes":"ok"}\n```'
    )
    expect(r?.prompt).toBe('A girl cycling')
    expect(r?.parts.subject).toBe('a girl')
    expect(r?.parts.avoid).toBe('')
    expect(r?.variants).toHaveLength(1)
  })

  it('không phải JSON thì coi cả câu trả lời là prompt', () => {
    expect(parseStandardized('Just a prompt')?.prompt).toBe('Just a prompt')
    expect(parseStandardized('   ')).toBeNull()
  })

  it('ghép prompt từ các ô, Midjourney thêm --ar', () => {
    const parts = { ...emptyParts(), subject: 'a cat', action: 'sleeping.', lighting: 'warm window light' }
    expect(assemblePrompt(parts, '16:9', 'gemini')).toBe('a cat, sleeping. Lighting: warm window light. Aspect ratio 16:9.')
    expect(assemblePrompt(parts, '1:1', 'midjourney')).toMatch(/--ar 1:1$/)
    expect(assemblePrompt(emptyParts(), '1:1', 'gemini')).toBe('')
  })

  it('yêu cầu có ảnh mẫu nói rõ phải giữ ảnh mẫu', () => {
    const req = buildStandardizeRequest({ description: '', style: '', aspect: '9:16', target: 'midjourney', withImage: true })
    expect(req).toContain('reference image')
    expect(req).toContain('--ar')
  })
})
