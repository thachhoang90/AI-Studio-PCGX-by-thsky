import { describe, expect, it } from 'vitest'
import {
  applyMemory,
  buildChapterContext,
  buildChapterRequest,
  buildContinueRequest,
  buildMemoryRequest,
  buildOutlineRequest,
  chapterTail,
  countWords,
  newNovel,
  novelMeta,
  novelToMarkdown,
  parseBible,
  parseCheck,
  parseMemory,
  parseNovel,
  parseOutline,
  splitChapterTitle,
  type Novel
} from './novel'

function sample(chapters: number, chapterText = 'Mưa rơi trên mái phố cổ. Lan bước ra khỏi hiệu sách.'): Novel {
  const n = newNovel('Phố mưa')
  n.bible = { ...n.bible, genre: 'Lãng mạn', style: 'Trầm, nhiều hình ảnh', rules: 'Lan không biết bơi.' }
  n.characters = [{ id: 'nv-aaaa1', name: 'Lan', role: 'chính', profile: 'Chủ hiệu sách, 28 tuổi', arc: 'Học cách tin người', state: '' }]
  for (let i = 0; i < chapters; i++) {
    const id = `ch-test${i}x`
    n.plans.push({ id, title: `Tên ${i + 1}`, beats: `Nhịp A của chương ${i + 1}\nNhịp B` })
    if (i < chapters - 1)
      n.chapters[id] = {
        text: `# Chương ${i + 1}: Tên ${i + 1}\n${chapterText} Kết chương ${i + 1}.`,
        summary: `Tóm tắt dài chương ${i + 1}.`,
        oneLine: `Một dòng chương ${i + 1}.`,
        remembered: true,
        updatedAt: 1
      }
  }
  return n
}

describe('viết tiểu thuyết: gói bối cảnh giữ liền mạch', () => {
  it('gửi kinh thư, dàn ý chương, đoạn cuối chương trước, tóm tắt gần và một dòng cho chương xa', () => {
    const n = sample(8)
    const ctx = buildChapterContext(n, 7)
    expect(ctx).toContain('[KINH THƯ]')
    expect(ctx).toContain('Lan không biết bơi.')
    expect(ctx).toContain('DÀN Ý CHƯƠNG 8')
    expect(ctx).toContain('Kết chương 7.')
    expect(ctx).toContain('Tóm tắt dài chương 7.')
    expect(ctx).toContain('Tóm tắt dài chương 5.')
    expect(ctx).not.toContain('Tóm tắt dài chương 4.')
    expect(ctx).toContain('Một dòng chương 1.')
    expect(buildChapterRequest(n, 7, { notes: 'thêm mưa' })).toMatch(/khoảng 2500 chữ[\s\S]*thêm mưa/)
    expect(buildContinueRequest(n, 7, 'đoạn dở dang')).toContain('Viết tiếp Chương 8')
  })

  it('vượt trần thì bớt phần nhớ xa trước, vẫn giữ dàn ý chương', () => {
    const n = sample(120, 'Câu văn dài. '.repeat(400))
    for (const p of n.plans) {
      const d = n.chapters[p.id]
      if (d) d.summary = 'Tóm tắt rất dài. '.repeat(60)
    }
    const ctx = buildChapterContext(n, 119, { budget: 20_000 })
    expect(ctx.length).toBeLessThanOrEqual(21_000)
    expect(ctx).toContain('DÀN Ý CHƯƠNG 120')
    expect(ctx).toContain('ĐOẠN CUỐI CHƯƠNG TRƯỚC')
  })

  it('ghi nhớ: cập nhật tóm tắt, nhân vật, sự thật, đóng và mở tuyến truyện', () => {
    let n = sample(3)
    n.ledger.threads.push({ id: 'mt-aaaa1', text: 'Ai gửi lá thư không tên?', open: true, since: 1 })
    const reply = JSON.stringify({
      summary: 'Lan phát hiện người gửi thư là Minh.',
      one_line: 'Lá thư có chủ.',
      characters: [
        { name: 'lan', state: 'Bối rối, giữ lá thư' },
        { name: 'Minh', new: true, role: 'bạn cũ', profile: 'Thợ ảnh', state: 'Đứng chờ dưới mưa' }
      ],
      facts: ['Minh là người gửi thư'],
      threads_opened: ['Vì sao Minh rời phố năm năm trước?'],
      threads_closed: ['Ai gửi lá thư không tên?'],
      timeline: ['Tối thứ bảy, cuối thu']
    })
    expect(buildMemoryRequest(n, 1, 'văn bản')).toContain('Ai gửi lá thư không tên?')
    const m = parseMemory('Đây:\n```json\n' + reply + '\n```')!
    n = applyMemory(n, n.plans[1]!.id, m)
    expect(n.characters.map((c) => c.name)).toEqual(['Lan', 'Minh'])
    expect(n.characters[0]!.state).toBe('Bối rối, giữ lá thư')
    expect(n.ledger.facts).toContain('Minh là người gửi thư')
    expect(n.ledger.threads.find((t) => t.text.startsWith('Ai gửi'))!.open).toBe(false)
    expect(n.ledger.threads.find((t) => t.text.startsWith('Vì sao'))!.since).toBe(2)
    expect(n.ledger.timeline).toEqual(['Chương 2: Tối thứ bảy, cuối thu'])
    expect(n.chapters[n.plans[1]!.id]!.remembered).toBe(true)
    expect(parseMemory('không phải json')).toBeNull()
    // Ghi nhớ lại chương 1 sau khi chương 2 đã ghi nhớ: không ghi đè tình trạng nhân vật, mốc thời gian không trùng.
    n.chapters[n.plans[0]!.id] = { ...n.chapters[n.plans[0]!.id]!, remembered: false }
    n = applyMemory(n, n.plans[0]!.id, { ...m, characters: [{ name: 'Lan', state: 'cũ', isNew: false, role: '', profile: '' }], timeline: ['Sáng thứ sáu'] })
    n = applyMemory(n, n.plans[0]!.id, { ...m, characters: [], timeline: ['Sáng thứ sáu, sửa'] })
    expect(n.characters[0]!.state).toBe('Bối rối, giữ lá thư')
    expect(n.ledger.timeline).toEqual(['Chương 1: Sáng thứ sáu, sửa', 'Chương 2: Tối thứ bảy, cuối thu'])
  })

  it('đọc kinh thư, dàn ý, kết quả soát; xuất Markdown; đọc file lưu an toàn', () => {
    const b = parseBible(
      JSON.stringify({ title: 'Phố mưa', premise: 'Một hiệu sách', rules: ['Không có phép thuật', 'Năm 1998'], characters: [{ name: 'Lan', role: 'chính' }] })
    )!
    expect(b.bible.rules).toBe('Không có phép thuật\nNăm 1998')
    expect(b.characters[0]!.name).toBe('Lan')
    const plans = parseOutline(
      JSON.stringify({
        chapters: [
          { title: 'Mở', beats: ['a', 'b'] },
          { title: '', beats: [] }
        ]
      })
    )
    expect(plans).toHaveLength(1)
    expect(plans[0]!.beats).toBe('a\nb')
    expect(parseCheck('{"issues":[{"quote":"x","problem":"sai tên","fix":"đổi"}],"verdict":"ổn"}')!.issues).toHaveLength(1)
    const n = sample(3)
    expect(buildOutlineRequest(n, 5)).toContain('Chương 4')
    const md = novelToMarkdown(n)
    expect(md).toMatch(/^# Phố mưa/)
    expect(md).toContain('## Chương 1: Tên 1')
    expect(splitChapterTitle('# Chương 3: Gió\nVăn').title).toBe('Gió')
    expect(novelMeta(n)).toMatchObject({ chapters: 3, written: 2 })
    expect(countWords(' một  hai\nba ')).toBe(3)
    expect(chapterTail('a\n' + 'b'.repeat(5000), 3000).length).toBeLessThanOrEqual(3003)
    const back = parseNovel(JSON.parse(JSON.stringify(n)))!
    expect(back.plans).toHaveLength(3)
    expect(Object.keys(back.chapters)).toHaveLength(2)
    expect(parseNovel({ id: '../x' })).toBeNull()
  })
})
