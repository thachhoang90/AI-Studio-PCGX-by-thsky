import { describe, expect, it } from 'vitest'
import {
  buildCodeMessages,
  bundleForPreview,
  cleanCodePath,
  compactDiff,
  diffLines,
  filesFromPaste,
  filesInProgress,
  htmlEntries,
  looksLikeSecret,
  parseAgentReply,
  projectSlug
} from './codeAgent'

describe('đường dẫn file', () => {
  it('chỉ nhận đường dẫn tương đối, đuôi cho phép', () => {
    expect(cleanCodePath('./index.html')).toBe('index.html')
    expect(cleanCodePath('css\\style.css')).toBe('css/style.css')
    expect(cleanCodePath('../x.html')).toBeNull()
    expect(cleanCodePath('/etc/passwd.txt')).toBeNull()
    expect(cleanCodePath('C:/x.js')).toBeNull()
    expect(cleanCodePath('.env')).toBeNull()
    expect(cleanCodePath('run.exe')).toBeNull()
    expect(cleanCodePath('a/b/c/d/e.js')).toBeNull()
    expect(cleanCodePath('tên.html')).toBeNull()
  })
})

describe('đọc câu trả lời của trợ lý', () => {
  it('đọc lời nói, câu hỏi có lựa chọn, kế hoạch', () => {
    const r = parseAgentReply('<say>Tôi cần hỏi thêm.</say>\n<question options="Trên máy | Đưa lên mạng">Trang mở ở đâu?</question>\n<plan>\n- Tạo index.html\n2. Thêm form\n</plan>')
    expect(r.say).toBe('Tôi cần hỏi thêm.')
    expect(r.questions).toEqual([{ q: 'Trang mở ở đâu?', options: ['Trên máy', 'Đưa lên mạng'] }])
    expect(r.plan).toEqual(['Tạo index.html', 'Thêm form'])
  })

  it('đọc file, bỏ rào ```, từ chối đường dẫn xấu, báo file bị cắt', () => {
    const r = parseAgentReply('<file path="index.html">\n<h1>Xin chào</h1>\n</file>\n<file path="style.css">\n```css\nh1{color:red}\n```\n</file>\n<file path="../x.js">\nx\n</file>\n<delete path="old.js"/>\n<file path="script.js">\nconsole.log(1')
    expect(r.files).toEqual([
      { path: 'index.html', content: '<h1>Xin chào</h1>' },
      { path: 'style.css', content: 'h1{color:red}' }
    ])
    expect(r.rejected).toEqual(['../x.js'])
    expect(r.deletes).toEqual(['old.js'])
    expect(r.incomplete).toEqual(['script.js'])
  })

  it('không có thẻ thì coi cả câu là lời nói', () => {
    expect(parseAgentReply('Chào anh').say).toBe('Chào anh')
  })

  it('biết file nào đang viết dở', () => {
    expect(filesInProgress('<say>x</say><file path="a.html">abc')).toEqual(['a.html'])
  })
})

describe('tin nhắn gửi model', () => {
  it('rút gọn file trong câu trả lời cũ, gửi kèm file hiện tại', () => {
    const msgs = buildCodeMessages(
      [
        { role: 'user', text: 'Làm trang', at: 1 },
        { role: 'assistant', text: '<say>Xong</say><file path="index.html">\nNỘI DUNG DÀI\n</file>', at: 2 }
      ],
      [{ path: 'index.html', content: '<h1>A</h1>' }],
      'Nút to hơn'
    )
    expect(msgs.map((m) => m.role)).toEqual(['user', 'assistant', 'user'])
    expect(msgs[1]!.text).not.toContain('NỘI DUNG DÀI')
    expect(msgs[2]!.text).toContain('<current path="index.html">')
    expect(msgs[2]!.text).toContain('Nút to hơn')
  })
})

describe('xem trước', () => {
  it('chèn CSS, JS, SVG cục bộ vào trang', () => {
    const html = bundleForPreview(
      [
        { path: 'index.html', content: '<link rel="stylesheet" href="style.css"><script src="./js/app.js"></script><img src="logo.svg"><a href="https://x.vn">x</a>' },
        { path: 'style.css', content: 'body{}' },
        { path: 'js/app.js', content: 'alert("</script>")' },
        { path: 'logo.svg', content: '<svg/>' }
      ],
      'index.html'
    )!
    expect(html).toContain('<style data-file="style.css">')
    expect(html).toContain('<\\/script')
    expect(html).toContain('data:image/svg+xml')
    expect(html).toContain('https://x.vn')
    expect(bundleForPreview([], 'index.html')).toBeNull()
  })

  it('index.html đứng đầu danh sách trang', () => {
    expect(htmlEntries([{ path: 'b.html' }, { path: 'index.html' }, { path: 'x.css' }])).toEqual(['index.html', 'b.html'])
  })
})

describe('thay đổi và tiện ích', () => {
  it('so sánh dòng và gom dòng không đổi', () => {
    const d = diffLines('a\nb\nc', 'a\nB\nc\nd')!
    expect(d.filter((l) => l.type !== 'same').map((l) => `${l.type}:${l.text}`)).toEqual(['del:b', 'add:B', 'add:d'])
    const long = diffLines(Array.from({ length: 30 }, (_, i) => `l${i}`).join('\n'), Array.from({ length: 30 }, (_, i) => (i === 15 ? 'X' : `l${i}`)).join('\n'))!
    expect(compactDiff(long).some((l) => l.type === 'skip')).toBe(true)
  })

  it('nhận ra chuỗi giống khóa API', () => {
    expect(looksLikeSecret('const k = "sk-abcdefghijklmnopqrstuvwx"')).toBe(true)
    expect(looksLikeSecret('const k = prompt("Nhập khóa")')).toBe(false)
  })

  it('tên thư mục dự án không dấu', () => {
    expect(projectSlug('Trang đăng ký hội thảo!')).toBe('trang-dang-ky-hoi-thao')
  })

  it('đọc code chép từ trang chat', () => {
    expect(filesFromPaste('Đây:\n```html\n<!doctype html><p>x</p>\n```\n```css\np{}\n```').map((f) => f.path)).toEqual(['index.html', 'style.css'])
    expect(filesFromPaste('<!DOCTYPE html><html></html>')[0]!.path).toBe('index.html')
  })
})
