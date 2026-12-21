import { describe, expect, it } from 'vitest'
import { OFFICIAL, SseParser, buildAsk, cleanAskRequest, kingOfApiPreset, parseStreamData, relayToConnection } from './ai'

const king = relayToConnection(kingOfApiPreset())
const anthropic = OFFICIAL.find((c) => c.id === 'anthropic')!
const google = OFFICIAL.find((c) => c.id === 'google')!

describe('kiểm tra yêu cầu từ giao diện', () => {
  it('nhận nhiều lượt và ảnh hợp lệ', () => {
    const r = cleanAskRequest({
      system: 'sys',
      maxTokens: 500,
      messages: [
        { role: 'user', text: 'a' },
        { role: 'assistant', text: 'b' },
        { role: 'user', text: 'c', images: [{ mediaType: 'image/jpeg', data: 'QUJD' }] }
      ]
    })
    expect(typeof r).toBe('object')
  })

  it('từ chối ảnh hỏng, tin cuối của model, trần token lạ', () => {
    expect(cleanAskRequest({ messages: [{ role: 'user', text: 'a', images: [{ mediaType: 'image/gif', data: 'QUJD' }] }] })).toBeTypeOf('string')
    expect(cleanAskRequest({ messages: [{ role: 'user', text: 'a', images: [{ mediaType: 'image/png', data: 'not base64!' }] }] })).toBeTypeOf('string')
    expect(cleanAskRequest({ messages: [{ role: 'assistant', text: 'a' }] })).toBeTypeOf('string')
    expect(cleanAskRequest({ prompt: 'a', maxTokens: 999_999 })).toBeTypeOf('string')
    expect(cleanAskRequest(null)).toBeTypeOf('string')
  })
})

describe('câu trả lời hiện dần', () => {
  it('xin hiện dần đúng cách theo kiểu API', () => {
    expect(JSON.parse(buildAsk(king, 'k', 'm', { prompt: 'a' }, true).body!).stream).toBe(true)
    expect(JSON.parse(buildAsk(anthropic, 'k', 'm', { prompt: 'a' }, true).body!).stream).toBe(true)
    expect(buildAsk(google, 'k', 'm', { prompt: 'a' }, true).url).toContain(':streamGenerateContent?alt=sse')
  })

  it('gửi ảnh và lượt trước đúng khuôn từng hãng', () => {
    const req = {
      messages: [
        { role: 'user' as const, text: 'đầu' },
        { role: 'assistant' as const, text: 'đáp' },
        { role: 'user' as const, text: 'tả ảnh', images: [{ mediaType: 'image/png' as const, data: 'QUJD' }] }
      ]
    }
    const o = JSON.parse(buildAsk(king, 'k', 'm', req).body!)
    expect(o.messages[2].content[0].image_url.url).toBe('data:image/png;base64,QUJD')
    const a = JSON.parse(buildAsk(anthropic, 'k', 'm', req).body!)
    expect(a.messages[2].content[0].source.data).toBe('QUJD')
    const g = JSON.parse(buildAsk(google, 'k', 'm', req).body!)
    expect(g.contents[1].role).toBe('model')
    expect(g.contents[2].parts[0].inline_data.mime_type).toBe('image/png')
  })

  it('tách khối dữ liệu kể cả khi bị cắt giữa chừng', () => {
    const p = new SseParser()
    expect(p.push('data: {"a":1}\n\ndata: {"b"')).toEqual(['{"a":1}'])
    expect(p.push(':2}\r\n\r\nevent: x\ndata: [DONE]')).toEqual(['{"b":2}'])
    expect(p.flush()).toEqual(['[DONE]'])
  })

  it('đọc mẩu chữ ba kiểu API', () => {
    expect(parseStreamData(king, '{"choices":[{"delta":{"content":"Xin"}}]}')).toEqual({ text: 'Xin' })
    expect(parseStreamData(king, '{"choices":[{"delta":{},"finish_reason":"length"}]}')).toEqual({ truncated: true })
    expect(parseStreamData(king, '[DONE]')).toEqual({})
    expect(parseStreamData(anthropic, '{"type":"content_block_delta","delta":{"type":"text_delta","text":"A"}}')).toEqual({ text: 'A' })
    expect(parseStreamData(anthropic, '{"type":"message_delta","delta":{"stop_reason":"max_tokens"}}')).toEqual({ truncated: true })
    expect(parseStreamData(anthropic, '{"type":"error","error":{"message":"overloaded"}}').error).toContain('overloaded')
    expect(parseStreamData(google, '{"candidates":[{"content":{"parts":[{"text":"x","thought":true},{"text":"B"}]}}]}')).toEqual({ text: 'B' })
  })
})
