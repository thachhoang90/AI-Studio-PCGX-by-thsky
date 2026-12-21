import { describe, expect, it } from 'vitest'
import { decideNavigation, decidePopup, externalUrlFor, sanitizeRects } from './chat'

describe('chat đăng nhập', () => {
  it('chỉ cho trang https trong khung chat', () => {
    expect(decideNavigation('https://claude.ai/new')).toBe('allow')
    expect(decideNavigation('http://example.com')).toBe('external')
    expect(decideNavigation('file:///C:/x')).toBe('block')
  })

  it('cửa sổ đăng nhập Google mở trong app, trang lạ mở bằng trình duyệt', () => {
    expect(decidePopup('https://accounts.google.com/signin', 'gemini')).toBe('popup')
    expect(decidePopup('https://example.com', 'claude')).toBe('external')
    expect(decidePopup('javascript:alert(1)', 'claude')).toBe('block')
  })

  it('mở ngoài trang đang xem, hoặc trang đầu của hãng', () => {
    expect(externalUrlFor('chatgpt', 'https://chatgpt.com/c/1')).toBe('https://chatgpt.com/c/1')
    expect(externalUrlFor('gemini', '')).toBe('https://gemini.google.com/app')
  })

  it('kiểm tra vị trí khung trước khi đặt trang chat', () => {
    expect(sanitizeRects([{ vendor: 'claude', x: 10.4, y: -5, width: 300, height: 200 }])).toEqual([
      { vendor: 'claude', x: 10, y: 0, width: 300, height: 200 }
    ])
    expect(sanitizeRects([{ vendor: 'khac', x: 0, y: 0, width: 1, height: 1 }])).toEqual([])
    expect(sanitizeRects('sai')).toEqual([])
  })
})
