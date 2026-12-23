import { describe, expect, it } from 'vitest'
import { aggregate, byModel, entryCost, formatUsd, parseModelPrice, parseUsage, priceKey, type LedgerEntry } from './cost'

const day = (d: number, h = 10): number => new Date(2026, 11, d, h).getTime()
const e = (over: Partial<LedgerEntry>): LedgerEntry => ({ at: day(21), conn: 'relay-kingofapi', model: 'claude-sonnet-5-5', task: 'kich_ban', input: 1000, output: 2000, images: 0, estimated: false, ...over })

describe('sổ chi phí', () => {
  it('đọc số token ba kiểu API', () => {
    expect(parseUsage('openai', { usage: { prompt_tokens: 10, completion_tokens: 20 } })).toEqual({ input: 10, output: 20 })
    expect(parseUsage('anthropic', { type: 'message_start', message: { usage: { input_tokens: 5, cache_read_input_tokens: 3, output_tokens: 1 } } })).toEqual({ input: 8, output: 1 })
    expect(parseUsage('gemini', { usageMetadata: { promptTokenCount: 7, candidatesTokenCount: 1290, thoughtsTokenCount: 10 } })).toEqual({ input: 7, output: 1300 })
    expect(parseUsage('openai', { choices: [] })).toEqual({})
  })

  it('đọc giá trong danh sách model, đổi giá mỗi token ra mỗi triệu token', () => {
    expect(parseModelPrice({ id: 'x', pricing: { input: 0.05, output: 0.25 } })).toEqual({ input: 0.05, output: 0.25 })
    expect(parseModelPrice({ id: 'x', pricing: { prompt: '0.000003', completion: '0.000015' } })).toEqual({ input: 3, output: 15 })
    expect(parseModelPrice({ id: 'x' })).toBeNull()
  })

  it('tính tiền và gộp theo ngày, tháng, model', () => {
    const prices = { [priceKey('relay-kingofapi', 'claude-sonnet-5-5')]: { input: 1, output: 2, image: 0, source: 'manual' as const } }
    expect(entryCost(e({}), prices)).toBeCloseTo(0.005)
    expect(entryCost(e({ model: 'khac' }), prices)).toBeNull()
    const list = [e({}), e({ at: day(20) }), e({ model: 'khac', estimated: true })]
    const days = aggregate(list, prices, 'day')
    expect(days.map((r) => r.key)).toEqual(['2026-12-21', '2026-12-20'])
    expect(days[0]).toMatchObject({ calls: 2, missingPrice: true, estimated: true })
    expect(aggregate(list, prices, 'month')[0]).toMatchObject({ key: '2026-12', calls: 3 })
    expect(byModel(list, prices)[0]!.model).toBe('claude-sonnet-5-5')
    expect(formatUsd(0.005)).toBe('$0.0050')
    expect(formatUsd(1.234)).toBe('$1.23')
  })
})

import { compactTokens, platformOf, usageByPlatform } from './cost'

describe('token theo nền tảng', () => {
  it('nhận ra nền tảng theo tên model và gom số liệu', () => {
    expect(platformOf('gpt-6.1-sol').label).toBe('GPT')
    expect(platformOf('claude-sonnet-5-5').label).toBe('Claude')
    expect(platformOf('models/gemini-3.1-flash-image').label).toBe('Gemini')
    expect(platformOf('la-model').label).toBe('Khác')
    const rows = usageByPlatform([
      { at: 1, conn: 'a', model: 'gpt-6.1-sol', task: 'kich_ban', input: 1000, output: 2000, images: 0, estimated: false },
      { at: 2, conn: 'a', model: 'claude-opus-5-5', task: 'kich_ban', input: 100, output: 100, images: 0, estimated: false },
      { at: 3, conn: 'g', model: 'gemini-3.1-flash-image', task: 'tao_anh', input: 20, output: 1290, images: 1, estimated: false }
    ])
    expect(rows.map((r) => [r.label, r.tokens])).toEqual([
      ['GPT', 3000],
      ['Gemini', 1310],
      ['Claude', 200]
    ])
    expect(compactTokens(293_400)).toBe('293K')
    expect(compactTokens(1_250_000)).toBe('1,3M')
    expect(compactTokens(512)).toBe('512')
  })
})
