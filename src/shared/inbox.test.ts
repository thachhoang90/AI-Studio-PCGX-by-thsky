import { describe, expect, it } from 'vitest'
import { classifyPaste } from './inbox'

describe('nhận loại nội dung dán vào Hộp nhận', () => {
  it('nhận code, JSON, prompt ảnh và văn bản', () => {
    expect(classifyPaste('```html\n<!doctype html><html></html>\n```').kind).toBe('code')
    expect(classifyPaste('{"a": 1}').kind).toBe('json')
    expect(classifyPaste('A cinematic photo of a girl cycling through Hanoi old quarter, soft morning lighting, 35mm shot').kind).toBe('prompt')
    expect(classifyPaste('Cảnh 1: mở đầu bằng câu hỏi gây tò mò.').kind).toBe('van_ban')
  })
})
