import { describe, expect, it } from 'vitest'
import {
  buildDrawRequest,
  buildDrawReviseRequest,
  drawFontRule,
  drawFromAnalysis,
  drawFromIdea,
  embedFonts,
  emptyDrawBrief,
  extractSvg,
  looksCut,
  sanitizeSvg,
  svgSize
} from './codeDraw'
import type { FontEntry } from './fonts'

const font: FontEntry = { id: 'font-abc123', family: 'UTM Avo', fileName: 'a.ttf', format: 'ttf', size: 1, category: 'sans', role: 'tieu-de', addedAt: 1 }

describe('vẽ bằng mã', () => {
  it('dựng yêu cầu: khổ, chữ giữ nguyên, font quy định hoặc font hệ thống', () => {
    const b = { ...emptyDrawBrief(), topic: 'Khai trương quán cà phê', texts: 'KHAI TRƯƠNG\nGiảm 30%', aspect: '16:9' as const }
    const withFonts = buildDrawRequest(b, drawFontRule([font]))
    expect(withFonts).toContain('width 1600, height 900')
    expect(withFonts).toContain('"KHAI TRƯƠNG"')
    expect(withFonts).toContain(`font-family="'UTM Avo'"`)
    expect(buildDrawRequest(b, drawFontRule([]))).toContain('Segoe UI')
    expect(buildDrawReviseRequest('<svg></svg>', 'đổi nền xanh', drawFontRule([]))).toContain('đổi nền xanh')
  })

  it('lấy ý tưởng và mẫu đã phân tích làm đầu vào', () => {
    const a = drawFromAnalysis(
      {
        description: 'Poster đỏ',
        prompt: 'p',
        promptVi: '',
        parts: {} as never,
        palette: ['#C62828'],
        texts: ['PHỞ'],
        layout: 'tiêu đề trên',
        typography: 'không chân',
        negative: '',
        notes: ''
      },
      { newText: 'BÚN CHẢ', subject: 'quán bún', colors: '', notes: '', closeness: 'giong', aspect: '4:5', target: 'gemini' }
    )
    expect(a.brief.colors).toContain('#C62828')
    expect(a.context.join('\n')).toContain('tiêu đề trên')
    const i = drawFromIdea(
      { title: 'Tối giản', concept: 'nền trắng', layout: 'trái phải', palette: ['#FFFFFF'], fonts: '', text: ['ĂN SÁNG'], prompt: 'x', promptVi: '' },
      'youtube',
      '16:9',
      'Ăn sáng'
    )
    expect(i.brief.aspect).toBe('16:9')
    expect(i.brief.texts).toBe('ĂN SÁNG')
  })

  it('tách và làm sạch SVG', () => {
    const reply =
      'Đây:\n```svg\n<?xml version="1.0"?><svg width="1080" height="1350" viewBox="0 0 1080 1350"><script>alert(1)</script><rect onclick="x()" fill="url(#g)" width="10" height="10"/><image href="https://evil/x.png"/><a href="https://x"><text style="background:url(https://t/a)">Chữ</text></a><foreignObject><div/></foreignObject><style>@import url(https://x.css); .a{fill:red}</style></svg>\n```'
    const raw = extractSvg(reply)!
    const s = sanitizeSvg(raw)!
    expect(s).toMatch(/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg"/)
    expect(s).not.toMatch(/script|onclick|evil|foreignObject|@import|https:\/\/x|https:\/\/t/)
    expect(s).toContain('url(#g)')
    expect(s).toContain('<g><text')
    expect(svgSize(s, '1:1')).toEqual({ w: 1080, h: 1350 })
    expect(svgSize('<svg viewBox="0 0 1600 900">', '1:1')).toEqual({ w: 1600, h: 900 })
    expect(svgSize('<svg>', '9:16')).toEqual({ w: 1080, h: 1920 })
    expect(extractSvg('không có hình')).toBeNull()
    expect(looksCut('```svg\n<svg width="1"><rect')).toBe(true)
    expect(sanitizeSvg('<div>x</div>')).toBeNull()
    // Làm sạch lần hai không đổi gì (app kiểm lại bản vẽ đã lưu khi mở lại).
    expect(sanitizeSvg(s)).toBe(s)
  })

  it('nhúng font vào SVG', () => {
    const out = embedFonts('<svg xmlns="http://www.w3.org/2000/svg"><text>a</text></svg>', [{ family: "UTM 'Avo'", format: 'woff2', base64: 'AAAA' }])
    expect(out).toContain("@font-face{font-family:'UTM Avo';src:url(data:font/woff2;base64,AAAA) format('woff2');}")
    expect(out.indexOf('<defs>')).toBeLessThan(out.indexOf('<text>'))
  })
})
