import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { KINGOFAPI_ID } from '../shared/ai'
import { AiClient, type Fetcher } from './aiClient'
import { AiStore, type Cipher } from './aiStore'

// Mã hóa giả: đảo chuỗi và thêm tiền tố, đủ để thấy khóa không nằm nguyên văn trong file.
const cipher: Cipher = {
  available: async () => true,
  encrypt: async (text) => Buffer.from(`enc:${[...text].reverse().join('')}`),
  decrypt: async (data) => ({ text: [...data.toString().slice(4)].reverse().join(''), reEncrypt: false })
}

let dir = ''
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'ai-studio-'))
})
afterEach(async () => {
  await rm(dir, { recursive: true, force: true })
})

describe('lưu khóa', () => {
  it('khóa được mã hóa trong file và đọc lại được', async () => {
    const file = join(dir, 'khoa-api.json')
    const store = new AiStore(file, cipher)
    await store.load()
    await store.setKey(KINGOFAPI_ID, 'sk-bimat-123456')
    const raw = await readFile(file, 'utf8')
    expect(raw).not.toContain('sk-bimat-123456')
    expect(store.status().connections.find((c) => c.id === KINGOFAPI_ID)).toMatchObject({ hasKey: true, tail: '3456' })
    expect(JSON.stringify(store.status())).not.toContain('sk-bimat-123456')

    const again = new AiStore(file, cipher)
    await again.load()
    expect(again.getKey(KINGOFAPI_ID)).toBe('sk-bimat-123456')
  })

  it('không lưu khi máy không mã hóa được', async () => {
    const store = new AiStore(join(dir, 'k.json'), { ...cipher, available: async () => false })
    await store.load()
    await expect(store.setKey('openai', 'sk-abcdef123')).rejects.toThrow()
  })

  it('xóa bên trung gian thì xóa luôn khóa của bên đó', async () => {
    const store = new AiStore(join(dir, 'k.json'), cipher)
    await store.load()
    await store.setKey(KINGOFAPI_ID, 'sk-abcdef123')
    await store.update((s) => {
      s.relays = []
    })
    expect(store.hasKey(KINGOFAPI_ID)).toBe(false)
  })
})

describe('thử kết nối và hỏi', () => {
  it('tải danh sách model, gợi ý model cho các việc, rồi hỏi được', async () => {
    const store = new AiStore(join(dir, 'k.json'), cipher)
    await store.load()
    await store.setKey(KINGOFAPI_ID, 'sk-abcdef123')
    const calls: { url: string; auth?: string; body?: string }[] = []
    const fetcher: Fetcher = async (url, init) => {
      calls.push({ url, auth: init.headers['Authorization'], body: init.body })
      const body = url.endsWith('/models')
        ? { data: [{ id: 'claude-sonnet-5-5' }, { id: 'gpt-6.1-sol', category: 'code' }] }
        : { choices: [{ message: { content: 'Chào anh' }, finish_reason: 'stop' }] }
      return { status: 200, ok: true, text: async () => JSON.stringify(body) }
    }
    const client = new AiClient(store, fetcher)
    const test = await client.test(KINGOFAPI_ID)
    expect(test.ok).toBe(true)
    expect(store.getSettings().tasks.code).toEqual({ conn: KINGOFAPI_ID, model: 'claude-sonnet-5-5' })
    const answer = await client.askForTask('kich_ban', { prompt: 'Chào', maxTokens: 100 })
    expect(answer).toMatchObject({ ok: true, text: 'Chào anh', model: 'claude-sonnet-5-5' })
    expect(calls[0]!.auth).toBe('Bearer sk-abcdef123')
    expect(JSON.parse(calls[1]!.body!).max_tokens).toBe(100)
  })

  it('báo lỗi khi khóa sai', async () => {
    const store = new AiStore(join(dir, 'k.json'), cipher)
    await store.load()
    await store.setKey(KINGOFAPI_ID, 'sk-sai-123456')
    const fetcher: Fetcher = async () => ({ status: 401, ok: false, text: async () => '{"error":{"message":"bad key"}}' })
    const r = await new AiClient(store, fetcher).test(KINGOFAPI_ID)
    expect(r).toMatchObject({ ok: false })
    if (!r.ok) expect(r.error).toContain('không đúng')
  })
})
