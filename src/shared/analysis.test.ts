import { describe, expect, it } from 'vitest'
import { buildAnalyzeRequest, buildIdeasRequest, buildRemakeRequest, parseAnalysis, parseIdeas } from './analysis'

const sample = JSON.stringify({
  description_vi: 'Một poster nền đỏ, chữ vàng lớn ở giữa.',
  prompt: 'A red poster with large yellow centered headline',
  prompt_vi: 'Poster đỏ',
  parts: { subject: 'poster', colors: 'red, yellow' },
  palette: ['#C62828', '#FFD54F', 'đỏ'],
  text_in_image: ['GIẢM GIÁ 50%'],
  layout_vi: 'Tiêu đề giữa, logo góc phải',
  typography_vi: 'Chữ không chân, đậm',
  negative: 'blurry',
  notes: ''
})

describe('phân tích ảnh và thiết kế', () => {
  it('đọc kết quả phân tích, kể cả khi bọc trong rào ```json hay có chữ thừa', () => {
    const a = parseAnalysis(`Đây là kết quả:\n\`\`\`json\n${sample}\n\`\`\``)
    expect(a?.prompt).toContain('red poster')
    expect(a?.palette).toEqual(['#C62828', '#FFD54F'])
    expect(a?.texts).toEqual(['GIẢM GIÁ 50%'])
    expect(a?.parts.subject).toBe('poster')
    expect(parseAnalysis('không phải JSON')).toBeNull()
    expect(parseAnalysis('{"prompt": "x"}')).toBeNull()
  })

  it('ghép yêu cầu phân tích và tái hiện với nội dung mới', () => {
    expect(buildAnalyzeRequest({ mode: 'thiet-ke', target: 'midjourney', focus: 'kiểu chữ', aspect: '4:5' })).toContain('--ar')
    const a = parseAnalysis(sample)!
    const r = buildRemakeRequest(a, { newText: 'KHAI TRƯƠNG\nGiảm 30%', subject: 'quán cà phê', colors: '', notes: '', closeness: 'giong', aspect: '4:5', target: 'gemini' })
    expect(r).toContain('KHAI TRƯƠNG')
    expect(r).toContain('"GIẢM GIÁ 50%"')
    expect(r).toContain('as closely as possible')
  })

  it('đọc danh sách ý tưởng, bỏ ý tưởng không có prompt', () => {
    const text = JSON.stringify({ ideas: [{ title: 'Tối giản', concept_vi: 'x', prompt: 'minimal poster', palette: ['#000000'] }, { title: 'Hỏng' }] })
    const ideas = parseIdeas(text)
    expect(ideas).toHaveLength(1)
    expect(ideas[0]?.palette).toEqual(['#000000'])
    expect(buildIdeasRequest({ kind: 'youtube', topic: 'mẹo', text: '', style: '', colors: '', audience: '', count: 9, aspect: '16:9', target: 'gemini' })).toContain('Number of ideas: 6')
  })
})
