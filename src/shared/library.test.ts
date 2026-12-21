import { describe, expect, it } from 'vitest'
import { cleanLibrary, filterItems, type LibraryItem } from './library'
import { buildGeminiImageRequest, isGeminiImageModel, parseGeminiImage } from './imageGen'

const item = (over: Partial<LibraryItem>): LibraryItem => ({
  id: 'kb-1',
  kind: 'script',
  title: 'Giữ ấm mùa đông',
  project: '',
  createdAt: 1,
  updatedAt: 1,
  model: 'm',
  text: 'Cảnh 1',
  ...over
})

describe('Thư viện', () => {
  it('bỏ mục hỏng, ảnh thiếu file, dự án không còn', () => {
    const s = cleanLibrary({
      projects: [{ id: 'da-1', name: 'Kênh A', createdAt: 1 }],
      items: [item({ project: 'da-1' }), item({ id: 'kb-2', project: 'da-x' }), { id: 'anh-1', kind: 'image', title: 'x' }, { id: 'BAD ID' }],
      activeProject: 'da-x'
    })
    expect(s.items.map((i) => [i.id, i.project])).toEqual([
      ['kb-1', 'da-1'],
      ['kb-2', '']
    ])
    expect(s.activeProject).toBe('')
  })

  it('lọc theo loại, dự án và chữ không dấu', () => {
    const list = [item({}), item({ id: 'pr-1', kind: 'prompt', title: 'Con mèo', project: 'da-1', updatedAt: 5 })]
    expect(filterItems(list, { query: 'giu am' }).map((i) => i.id)).toEqual(['kb-1'])
    expect(filterItems(list, { project: 'da-1' }).map((i) => i.id)).toEqual(['pr-1'])
    expect(filterItems(list, { project: '*', kind: 'script' })).toHaveLength(1)
    expect(filterItems(list, {}).map((i) => i.id)).toEqual(['pr-1', 'kb-1'])
  })
})

describe('tạo ảnh Gemini', () => {
  it('đặt ảnh tham chiếu trước chữ, khóa trong header', () => {
    const req = buildGeminiImageRequest('https://g/v1beta', 'KEY', 'gemini-3.1-flash-image', 'a cat', '9:16', [{ mediaType: 'image/png', data: 'QUJD' }])
    expect(req.url).not.toContain('KEY')
    const body = JSON.parse(req.body!)
    expect(body.contents[0].parts[0].inline_data.data).toBe('QUJD')
    expect(body.generationConfig.imageConfig.aspectRatio).toBe('9:16')
    expect(JSON.parse(buildGeminiImageRequest('https://g', 'K', 'm', 'p', '1:1', [], false).body!).generationConfig.imageConfig).toBeUndefined()
  })

  it('lấy ảnh cuối không phải ảnh nháp', () => {
    const r = parseGeminiImage({
      candidates: [{ content: { parts: [{ inlineData: { data: 'AAAA', mimeType: 'image/png' }, thought: true }, { text: 'Đây' }, { inlineData: { data: 'QUJD', mimeType: 'image/jpeg' } }] } }]
    })
    expect(r).toMatchObject({ ok: true, b64: 'QUJD', mediaType: 'image/jpeg', note: 'Đây' })
    expect(parseGeminiImage({ promptFeedback: { blockReason: 'SAFETY' } }).ok).toBe(false)
    expect(parseGeminiImage({ candidates: [{ finishReason: 'IMAGE_SAFETY', content: { parts: [] } }] })).toMatchObject({ ok: false })
  })

  it('chỉ nhận tên model ảnh của Gemini', () => {
    expect(isGeminiImageModel('gemini-3-pro-image')).toBe(true)
    expect(isGeminiImageModel('gemini-3-pro')).toBe(false)
    expect(isGeminiImageModel('../x-image')).toBe(false)
  })
})
