import { describe, expect, it } from 'vitest'
import { zlibSync } from 'fflate'
import { buildAnalyzeRequest, buildIdeasRequest, buildRemakeRequest, type ImageAnalysis } from './analysis'
import {
  FontLibrary,
  detectFormat,
  familyFromFileName,
  fontImageSuffix,
  fontRule,
  guessCategory,
  parseFontIndex,
  readFontFamily,
  type FontBackend,
  type FontEntry
} from './fonts'

/** Bảng name nhỏ: một bản ghi nameID 1, Windows, UTF-16BE. */
function nameTable(family: string): Uint8Array {
  const str = new Uint8Array(family.length * 2)
  for (let i = 0; i < family.length; i++) {
    str[i * 2] = family.charCodeAt(i) >> 8
    str[i * 2 + 1] = family.charCodeAt(i) & 0xff
  }
  const t = new Uint8Array(6 + 12 + str.length)
  const v = new DataView(t.buffer)
  v.setUint16(2, 1)
  v.setUint16(4, 18)
  v.setUint16(6, 3)
  v.setUint16(8, 1)
  v.setUint16(10, 0x409)
  v.setUint16(12, 1)
  v.setUint16(14, str.length)
  v.setUint16(16, 0)
  t.set(str, 18)
  return t
}

function ttf(family: string): Uint8Array {
  const table = nameTable(family)
  const out = new Uint8Array(12 + 16 + table.length)
  const v = new DataView(out.buffer)
  v.setUint32(0, 0x00010000)
  v.setUint16(4, 1)
  out.set([110, 97, 109, 101], 12)
  v.setUint32(20, 28)
  v.setUint32(24, table.length)
  out.set(table, 28)
  return out
}

function woff(family: string): Uint8Array {
  const table = nameTable(family)
  const comp = zlibSync(table)
  const out = new Uint8Array(44 + 20 + comp.length)
  const v = new DataView(out.buffer)
  out.set([119, 79, 70, 70], 0)
  v.setUint16(12, 1)
  out.set([110, 97, 109, 101], 44)
  v.setUint32(48, 64)
  v.setUint32(52, comp.length)
  v.setUint32(56, table.length)
  out.set(comp, 64)
  return out
}

function memoryBackend(): FontBackend & { files: Map<string, Uint8Array> } {
  let index: unknown = []
  const files = new Map<string, Uint8Array>()
  return {
    files,
    readIndex: async () => index,
    writeIndex: async (e) => {
      index = JSON.parse(JSON.stringify(e))
    },
    readFile: async (id) => files.get(id) ?? null,
    writeFile: async (id, _f, b) => void files.set(id, b),
    deleteFile: async (id) => void files.delete(id)
  }
}

const f = (over: Partial<FontEntry>): FontEntry => ({
  id: 'font-abc123',
  family: 'UTM Avo',
  fileName: 'UTM Avo.ttf',
  format: 'ttf',
  size: 100,
  category: 'sans',
  role: 'tat-ca',
  addedAt: 1,
  ...over
})

describe('font quy định', () => {
  it('nhận dạng file font và đọc tên họ font', () => {
    expect(detectFormat(ttf('Be Vietnam Pro'))).toBe('ttf')
    expect(readFontFamily(ttf('Be Vietnam Pro'))).toBe('Be Vietnam Pro')
    expect(readFontFamily(woff('SVN-Gilroy'))).toBe('SVN-Gilroy')
    expect(detectFormat(new TextEncoder().encode('<html>không phải font</html>'))).toBeNull()
    expect(familyFromFileName('Montserrat-Bold.ttf')).toBe('Montserrat')
    expect(guessCategory('Playfair Display')).toBe('serif')
    expect(guessCategory('Great Vibes Script')).toBe('script')
  })

  it('kho font: thêm, đổi, xóa, chặn file lạ', async () => {
    const be = memoryBackend()
    const lib = new FontLibrary(be)
    const a = await lib.add('a.ttf', ttf('Be Vietnam Pro'))
    expect(a.ok).toBe(true)
    const bad = await lib.add('virus.ttf', new Uint8Array(100))
    expect(bad.ok).toBe(false)
    const [x, y] = await Promise.all([lib.add('b.woff', woff('SVN-Gilroy')), lib.add('c.ttf', ttf('Lora'))])
    expect(x.ok && y.ok).toBe(true)
    expect((await lib.list()).map((e) => e.family)).toEqual(['Be Vietnam Pro', 'SVN-Gilroy', 'Lora'])
    const id = a.ok ? a.entry.id : ''
    await lib.update(id, { role: 'tieu-de', category: 'display' })
    expect((await lib.list())[0]).toMatchObject({ role: 'tieu-de', category: 'display' })
    expect(await lib.data(id)).toBeInstanceOf(Uint8Array)
    await lib.remove(id)
    expect((await lib.list()).length).toBe(2)
    expect(be.files.has(id)).toBe(false)
    expect(
      parseFontIndex([
        { id: '../x', family: 'a', format: 'ttf' },
        { id: 'font-ok1234', family: 'A"b<', format: 'exe' }
      ])
    ).toEqual([])
  })

  it('ràng buộc font vào prompt thiết kế khi bật', () => {
    const fonts = [f({ family: 'Lora', role: 'noi-dung', category: 'serif' }), f({ id: 'font-def456', family: 'UTM Avo', role: 'tieu-de' })]
    const rule = fontRule(fonts)
    expect(rule).toMatch(/ONLY these fonts/)
    expect(rule.indexOf('UTM Avo')).toBeLessThan(rule.indexOf('Lora'))
    expect(fontRule([], 'en')).toBe('')
    expect(fontRule(fonts, 'vi')).toMatch(/chỉ được dùng các font sau/)
    const analysis: ImageAnalysis = {
      description: '',
      prompt: 'a poster',
      promptVi: '',
      parts: {} as ImageAnalysis['parts'],
      layout: '',
      typography: '',
      palette: [],
      texts: [],
      negative: '',
      notes: ''
    }
    const remake = buildRemakeRequest(
      analysis,
      { newText: 'KHAI TRƯƠNG', subject: '', colors: '', notes: '', closeness: 'giong', aspect: '4:5', target: 'gemini' },
      rule
    )
    expect(remake).toContain('TYPOGRAPHY CONSTRAINT')
    expect(
      buildRemakeRequest(analysis, { newText: '', subject: '', colors: '', notes: '', closeness: 'giong', aspect: '4:5', target: 'gemini' })
    ).not.toContain('TYPOGRAPHY')
    expect(
      buildIdeasRequest({ kind: 'poster', topic: 'x', text: '', style: '', colors: '', audience: '', count: 2, aspect: '4:5', target: 'gemini' }, rule)
    ).toContain('UTM Avo')
    expect(buildAnalyzeRequest({ mode: 'thiet-ke', target: 'gemini', focus: '', aspect: '4:5' }, rule)).toContain('TYPOGRAPHY CONSTRAINT')
    expect(fontImageSuffix(fonts, 'headline set in "UTM Avo"')).toBe('')
    expect(fontImageSuffix(fonts, 'a poster')).toMatch(/only these fonts/)
  })
})
