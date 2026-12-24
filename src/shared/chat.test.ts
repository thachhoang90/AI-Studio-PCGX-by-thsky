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
    expect(sanitizeRects([{ vendor: 'claude', x: 10.4, y: -5, width: 300, height: 200 }])).toEqual([{ vendor: 'claude', x: 10, y: 0, width: 300, height: 200 }])
    expect(sanitizeRects([{ vendor: 'khac', x: 0, y: 0, width: 1, height: 1 }])).toEqual([])
    expect(sanitizeRects('sai')).toEqual([])
  })
})

import { parseCookieInput } from './chat'

describe('đăng nhập bằng cookie', () => {
  it('đọc dạng JSON xuất từ tiện ích, chỉ giữ cookie của hãng', () => {
    const json = JSON.stringify([
      { name: 'session', value: 'abc', domain: '.muse.ai', path: '/', secure: true, httpOnly: true, expirationDate: 1900000000, sameSite: 'lax' },
      { name: 'c_user', value: '123', domain: '.facebook.com', path: '/' },
      { name: 'evil', value: 'x', domain: '.evil.com', path: '/' }
    ])
    const r = parseCookieInput(json, 'muse')
    expect(r.cookies.map((c) => c.name)).toEqual(['session', 'c_user'])
    expect(r.skipped).toBe(1)
    expect(r.cookies[0]).toMatchObject({
      url: 'https://muse.ai/',
      domain: '.muse.ai',
      secure: true,
      httpOnly: true,
      expirationDate: 1900000000,
      sameSite: 'lax'
    })
  })

  it('đọc dạng tiêu đề và cookies.txt', () => {
    const h = parseCookieInput('Cookie: sso=a1; theme=dark; ;rác', 'grok')
    expect(h.cookies.map((c) => [c.name, c.url, c.domain])).toEqual([
      ['sso', 'https://grok.com/', '.grok.com'],
      ['theme', 'https://grok.com/', '.grok.com']
    ])
    const txt = '# Netscape HTTP Cookie File\n#HttpOnly_.muse.ai\tTRUE\t/\tTRUE\t1900000000\tsid\tzzz\n.other.com\tTRUE\t/\tTRUE\t0\tx\ty'
    const n = parseCookieInput(txt, 'muse')
    expect(n.cookies).toHaveLength(1)
    expect(n.cookies[0]).toMatchObject({ name: 'sid', httpOnly: true, domain: '.muse.ai' })
    expect(n.skipped).toBe(1)
    expect(parseCookieInput('', 'muse').error).toBeTruthy()
    expect(parseCookieInput('[{"name":"a","value":"b","domain":"x.com"}]', 'muse').error).toMatch(/Không có cookie/)
    expect(parseCookieInput('{oops', 'muse').error).toMatch(/JSON/)
  })
})
