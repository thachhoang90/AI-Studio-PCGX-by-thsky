import { describe, expect, it } from 'vitest'
import {
  KINGOFAPI_ID,
  OFFICIAL,
  allConnections,
  buildAsk,
  buildListModels,
  cleanBaseUrl,
  cleanKey,
  defaultAiSettings,
  describeHttpError,
  kingOfApiPreset,
  makeRelayId,
  parseAiSettings,
  parseAnswer,
  parseModels,
  relayToConnection,
  suggestModel
} from './ai'

const king = relayToConnection(kingOfApiPreset())
const openai = OFFICIAL.find((c) => c.id === 'openai')!
const anthropic = OFFICIAL.find((c) => c.id === 'anthropic')!
const google = OFFICIAL.find((c) => c.id === 'google')!

describe('địa chỉ và khóa', () => {
  it('chỉ nhận địa chỉ https, bỏ dấu / cuối', () => {
    expect(cleanBaseUrl('https://kingofapi.store/v1/')).toBe('https://kingofapi.store/v1')
    expect(cleanBaseUrl('http://kingofapi.store/v1')).toBeNull()
    expect(cleanBaseUrl('https://user:pass@x.com/v1')).toBeNull()
    expect(cleanBaseUrl('https://x.com/v1?key=abc')).toBeNull()
    expect(cleanBaseUrl('https://localhost/v1')).toBeNull()
    expect(cleanBaseUrl('không phải địa chỉ')).toBeNull()
  })

  it('khóa liền một dải, không dấu cách', () => {
    expect(cleanKey('  sk-abcdef123456  ')).toBe('sk-abcdef123456')
    expect(cleanKey('sk abc def 123')).toBeNull()
    expect(cleanKey('ngắn')).toBeNull()
  })

  it('mã bên trung gian không trùng', () => {
    expect(makeRelayId('Bên Đông Á', [])).toBe('relay-ben-dong-a')
    expect(makeRelayId('KingOfAPI', [KINGOFAPI_ID])).toBe('relay-kingofapi-2')
  })
})

describe('dựng yêu cầu', () => {
  it('KingOfAPI kiểu OpenAI: Bearer và max_tokens', () => {
    const list = buildListModels(king, 'k1')
    expect(list.url).toBe('https://kingofapi.store/v1/models')
    expect(list.headers['Authorization']).toBe('Bearer k1')
    const ask = buildAsk(king, 'k1', 'claude-sonnet-5-5', { prompt: 'Chào', maxTokens: 100 })
    expect(ask.url).toBe('https://kingofapi.store/v1/chat/completions')
    expect(JSON.parse(ask.body!)).toMatchObject({ model: 'claude-sonnet-5-5', max_tokens: 100 })
  })

  it('OpenAI chính thức dùng max_completion_tokens', () => {
    const ask = buildAsk(openai, 'k', 'gpt-x', { prompt: 'a', maxTokens: 50 })
    expect(JSON.parse(ask.body!)).toMatchObject({ max_completion_tokens: 50 })
  })

  it('kiểu Anthropic tự thêm /v1 khi địa chỉ gốc chưa có', () => {
    const relay = relayToConnection({ id: 'relay-k', name: 'K', compat: 'anthropic', baseUrl: 'https://kingofapi.store' })
    expect(buildAsk(relay, 'k', 'm', { prompt: 'a' }).url).toBe('https://kingofapi.store/v1/messages')
    expect(buildAsk(anthropic, 'k', 'm', { prompt: 'a' }).headers['x-api-key']).toBe('k')
    const withV1 = relayToConnection({ id: 'relay-k', name: 'K', compat: 'anthropic', baseUrl: 'https://a.b/v1' })
    expect(buildListModels(withV1, 'k').url).toBe('https://a.b/v1/models?limit=100')
  })

  it('Gemini đặt khóa trong header, không trong địa chỉ', () => {
    const req = buildAsk(google, 'AIzaKEY', 'gemini-x', { prompt: 'a' })
    expect(req.url).not.toContain('AIzaKEY')
    expect(req.headers['x-goog-api-key']).toBe('AIzaKEY')
  })
})

describe('đọc kết quả', () => {
  it('đọc danh sách model của bên trung gian, giữ nhóm code', () => {
    const models = parseModels(king, {
      data: [{ id: 'gpt-6.1-sol', category: 'code' }, { id: 'claude-sonnet-5-5' }, { id: 'bad name!' }, { id: 'claude-sonnet-5-5' }]
    })
    expect(models).toEqual([{ id: 'claude-sonnet-5-5' }, { id: 'gpt-6.1-sol', category: 'code' }])
  })

  it('OpenAI chính thức bỏ model không dùng để chat', () => {
    const ids = parseModels(openai, { data: [{ id: 'gpt-5' }, { id: 'text-embedding-3' }, { id: 'whisper-1' }] }).map((m) => m.id)
    expect(ids).toEqual(['gpt-5'])
  })

  it('đọc câu trả lời ba kiểu API', () => {
    expect(parseAnswer(king, { choices: [{ message: { content: 'Xin chào' }, finish_reason: 'stop' }] })).toEqual({
      ok: true,
      text: 'Xin chào',
      truncated: false
    })
    expect(parseAnswer(anthropic, { content: [{ type: 'text', text: 'A' }], stop_reason: 'max_tokens' })).toEqual({
      ok: true,
      text: 'A',
      truncated: true
    })
    expect(parseAnswer(google, { candidates: [{ content: { parts: [{ text: 'nghĩ', thought: true }, { text: 'B' }] } }] })).toMatchObject({
      ok: true,
      text: 'B'
    })
    expect(parseAnswer(king, { choices: [] }).ok).toBe(false)
  })

  it('báo lỗi dễ hiểu', () => {
    expect(describeHttpError(king, 401, { error: { message: 'invalid key' } })).toContain('Khóa KingOfAPI không đúng')
    expect(describeHttpError(king, 402, null)).toContain('chưa nạp tiền')
  })
})

describe('thiết lập', () => {
  it('mặc định có sẵn KingOfAPI', () => {
    expect(defaultAiSettings().relays.map((r) => r.id)).toEqual([KINGOFAPI_ID])
    expect(allConnections(defaultAiSettings().relays)).toHaveLength(6)
  })

  it('Muse (Meta Model API): kiểu OpenAI, không gửi stream_options, bỏ model ảnh và giọng nói', () => {
    const meta = OFFICIAL.find((c) => c.id === 'meta')!
    const ask = buildAsk(meta, 'meta-test-key-123', 'muse-spark-1.3', { prompt: 'chào', maxTokens: 50 }, true)
    expect(ask.url).toBe('https://api.meta.ai/v1/chat/completions')
    const body = JSON.parse(ask.body!)
    expect(body).toMatchObject({ model: 'muse-spark-1.3', max_tokens: 50, stream: true })
    expect(body.stream_options).toBeUndefined()
    const models = parseModels(meta, { data: [{ id: 'muse-spark-1.3' }, { id: 'muse-image-2.0' }, { id: 'muse-realtime-voice' }] })
    expect(models.map((m) => m.id)).toEqual(['muse-spark-1.3'])
  })

  it('Grok (xAI): kiểu OpenAI, max_tokens, chỉ lấy model grok chữ', () => {
    const xai = OFFICIAL.find((c) => c.id === 'xai')!
    expect(xai.baseUrl).toBe('https://api.x.ai/v1')
    const ask = buildAsk(xai, 'xai-test-key-123', 'grok-4', { prompt: 'chào', maxTokens: 50 })
    expect(ask.url).toBe('https://api.x.ai/v1/chat/completions')
    expect(JSON.parse(ask.body!)).toMatchObject({ max_tokens: 50 })
    const models = parseModels(xai, { data: [{ id: 'grok-4' }, { id: 'grok-imagine-image' }, { id: 'gpt-x' }] })
    expect(models.map((m) => m.id)).toEqual(['grok-4'])
  })

  it('bỏ giá trị sai khi đọc file', () => {
    const s = parseAiSettings({
      relays: [kingOfApiPreset(), { id: 'relay-x', name: 'X', compat: 'openai', baseUrl: 'http://x.com' }],
      models: { [KINGOFAPI_ID]: [{ id: 'claude-sonnet-5-5' }, { id: '<script>' }], 'relay-x': [{ id: 'a' }] },
      tasks: { kich_ban: { conn: KINGOFAPI_ID, model: 'claude-sonnet-5-5' }, code: { conn: 'relay-x', model: 'a' } }
    })
    expect(s.relays.map((r) => r.id)).toEqual([KINGOFAPI_ID])
    expect(s.models[KINGOFAPI_ID]).toEqual([{ id: 'claude-sonnet-5-5' }])
    expect(s.models['relay-x']).toBeUndefined()
    expect(s.tasks.kich_ban).toEqual({ conn: KINGOFAPI_ID, model: 'claude-sonnet-5-5' })
    expect(s.tasks.code).toBeNull()
  })

  it('gợi ý model theo việc', () => {
    const list = [{ id: 'gpt-6.1-sol', category: 'code' }, { id: 'claude-sonnet-5-5' }, { id: 'glm-5.3-flash' }]
    expect(suggestModel('code', list)).toBe('claude-sonnet-5-5')
    expect(suggestModel('code', [{ id: 'gpt-6.1-sol' }, { id: 'glm-5.3-flash' }])).toBe('gpt-6.1-sol')
    expect(suggestModel('kich_ban', [{ id: 'gemini-x-image', category: 'image' }])).toBe('')
  })
})

import { pickFallbacks } from './ai'

describe('model dự phòng khi treo', () => {
  const conns = [
    {
      id: 'kingofapi',
      name: 'KingOfAPI',
      hasKey: true,
      models: [{ id: 'gpt-6.3-astra' }, { id: 'gpt-6.1-sol' }, { id: 'gemini-3-pro' }, { id: 'deepseek-v4' }]
    },
    { id: 'kingofapi-anthropic', name: 'KingOfAPI - Anthropic', hasKey: true, models: [{ id: 'gpt-6.3-astra' }, { id: 'claude-sonnet-5-5' }] },
    { id: 'google', name: 'Google', hasKey: false, models: [{ id: 'gemini-3.1-pro' }] }
  ]
  it('chọn model khác tên theo gợi ý trước, bỏ kết nối chưa có khóa', () => {
    const r = pickFallbacks('phan_tich', conns, { conn: 'kingofapi-anthropic', model: 'gpt-6.3-astra' })
    expect(r.map((x) => `${x.conn}|${x.model}`)).toEqual(['kingofapi|gpt-6.1-sol', 'kingofapi|gemini-3-pro'])
    expect(r[0]!.label).toBe('gpt-6.1-sol (KingOfAPI)')
  })
  it('hết model khác thì dùng cùng model qua kết nối khác', () => {
    const one = [conns[0]!, { ...conns[1]!, models: [{ id: 'gpt-6.3-astra' }] }].map((c) => ({
      ...c,
      models: c.models.filter((m) => m.id === 'gpt-6.3-astra')
    }))
    expect(pickFallbacks('phan_tich', one, { conn: 'kingofapi-anthropic', model: 'gpt-6.3-astra' }).map((x) => x.conn)).toEqual(['kingofapi'])
    expect(pickFallbacks('phan_tich', conns, null, 3).map((x) => x.model)).toEqual(['gpt-6.1-sol', 'gemini-3-pro', 'claude-sonnet-5-5'])
  })
})
