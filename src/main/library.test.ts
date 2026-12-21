import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { AiClient, type Fetcher } from '../shared/aiClient'
import { AiStore, type Cipher } from './aiStore'
import { Ledger } from './ledger'
import { LibraryStore } from './library'

const cipher: Cipher = {
  available: async () => true,
  encrypt: async (t) => Buffer.from(`enc:${t}`),
  decrypt: async (d) => ({ text: d.toString().slice(4), reEncrypt: false })
}

let dir = ''
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'ai-studio-lib-'))
})
afterEach(async () => {
  await rm(dir, { recursive: true, force: true })
})

describe('Thư viện trên máy', () => {
  it('lưu chữ, cập nhật theo nguồn, gom vào dự án đang làm, đọc lại được', async () => {
    const lib = new LibraryStore(join(dir, 'thu-vien'))
    await lib.load()
    const p = await lib.createProject('Kênh A')
    await lib.setActiveProject(p.id)
    const a = await lib.upsertText({ kind: 'script', title: 'Bản 1', text: 'Cảnh 1', model: 'm', sourceId: 'kb-abc' })
    const b = await lib.upsertText({ kind: 'script', title: 'Bản 2', text: 'Cảnh 1 sửa', model: 'm', sourceId: 'kb-abc' })
    expect(b.id).toBe(a.id)
    expect(lib.snapshot().items).toHaveLength(1)
    expect(lib.snapshot().items[0]).toMatchObject({ project: p.id, text: 'Cảnh 1 sửa', title: 'Bản 2' })
    const again = new LibraryStore(join(dir, 'thu-vien'))
    await again.load()
    expect(again.snapshot().items[0]?.text).toBe('Cảnh 1 sửa')
  })

  it('lưu ảnh ra file và xóa cả file khi xóa mục', async () => {
    const lib = new LibraryStore(join(dir, 'thu-vien'))
    await lib.load()
    const it1 = await lib.addImage(new Uint8Array([1, 2, 3]), 'image/png', 'a cat', 'gemini-x-image', '1:1')
    const path = lib.imagePath(it1.id)!
    expect(existsSync(path)).toBe(true)
    await lib.remove([it1.id])
    expect(existsSync(path)).toBe(false)
  })

  it('xóa dự án thì các mục vẫn còn, chỉ bỏ gom', async () => {
    const lib = new LibraryStore(join(dir, 'thu-vien'))
    await lib.load()
    const p = await lib.createProject('Kênh B')
    await lib.setActiveProject(p.id)
    await lib.upsertText({ kind: 'prompt', title: 't', text: 'x', model: '' })
    await lib.removeProject(p.id)
    expect(lib.snapshot()).toMatchObject({ activeProject: '', items: [{ project: '' }] })
  })
})

describe('sổ chi phí và tạo ảnh', () => {
  it('ghi sổ khi hỏi, giữ giá anh nhập khi có giá tự đọc', async () => {
    const ledger = new Ledger(join(dir, 'chi-phi.json'))
    await ledger.load()
    const store = new AiStore(join(dir, 'k.json'), cipher)
    await store.load()
    await store.setKey('relay-kingofapi', 'sk-abcdef123')
    await ledger.setPrice('relay-kingofapi', 'claude-sonnet-5-5', { input: 9, output: 9, image: 0, source: 'manual' })
    const fetcher: Fetcher = async (url) => ({
      status: 200,
      ok: true,
      text: async () =>
        JSON.stringify(
          url.endsWith('/models')
            ? { data: [{ id: 'claude-sonnet-5-5', pricing: { input: 1, output: 5 } }, { id: 'gpt-6.1-sol', pricing: { input: 0.05, output: 0.25 } }] }
            : { choices: [{ message: { content: 'ok' } }], usage: { prompt_tokens: 11, completion_tokens: 22 } }
        )
    })
    const client = new AiClient(store, fetcher, Date.now, {
      onUsage: (e) => ledger.record(e),
      onPrices: (c, p) => void ledger.setAutoPrices(c, p)
    })
    await client.test('relay-kingofapi')
    await new Promise((r) => setTimeout(r, 10))
    expect(ledger.data().prices['relay-kingofapi|claude-sonnet-5-5']).toMatchObject({ input: 9, source: 'manual' })
    expect(ledger.data().prices['relay-kingofapi|gpt-6.1-sol']).toMatchObject({ input: 0.05, output: 0.25, source: 'auto' })
    await client.askForTask('kich_ban', { prompt: 'Chào' })
    expect(ledger.data().entries.at(-1)).toMatchObject({ task: 'kich_ban', input: 11, output: 22, estimated: false })
    await ledger.save()
    expect(JSON.parse(await readFile(join(dir, 'chi-phi.json'), 'utf8')).entries).toHaveLength(1)
  })

  it('tạo nhiều ảnh, gửi lại không kèm khổ ảnh khi model không nhận', async () => {
    const store = new AiStore(join(dir, 'k.json'), cipher)
    await store.load()
    await store.setKey('google', 'AIzaTESTKEY123')
    const bodies: string[] = []
    const fetcher: Fetcher = async (_u, init) => {
      bodies.push(init.body ?? '')
      if (init.body?.includes('imageConfig')) return { status: 400, ok: false, text: async () => '{"error":{"message":"Unknown name \\"imageConfig\\""}}' }
      return {
        status: 200,
        ok: true,
        text: async () => JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: 'QUJD' } }] } }], usageMetadata: { promptTokenCount: 5, candidatesTokenCount: 1290 } })
      }
    }
    const used: number[] = []
    const client = new AiClient(store, fetcher, Date.now, { onUsage: (e) => used.push(e.images) })
    const r = await client.generateImages('gemini-3.1-flash-image', 'a cat', '16:9', 2, [])
    expect(r.every((x) => x.ok)).toBe(true)
    expect(bodies).toHaveLength(4)
    expect(used).toEqual([1, 1])
  })

  it('báo cần khóa Google khi chưa có', async () => {
    const store = new AiStore(join(dir, 'k.json'), cipher)
    await store.load()
    const client = new AiClient(store, async () => ({ status: 500, ok: false, text: async () => '' }))
    const r = await client.generateImages('gemini-3.1-flash-image', 'a cat', '1:1', 1, [])
    expect(r[0]).toMatchObject({ ok: false })
  })
})
