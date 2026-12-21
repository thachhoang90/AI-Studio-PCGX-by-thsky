import { describe, expect, it } from 'vitest'
import { createVault, open, seal, unlockVault } from './vault'

describe('két khóa của bản web', () => {
  it('mở đúng mật khẩu, từ chối mật khẩu sai, giải mã được khóa đã cất', async () => {
    const { file, key } = await createVault('mat-khau-dai')
    file.keys['openai'] = await seal(key, 'sk-test-0001')
    expect(await unlockVault(file, 'sai-mat-khau')).toBeNull()
    const again = await unlockVault(file, 'mat-khau-dai')
    expect(again).not.toBeNull()
    expect(await open(again!, file.keys['openai']!)).toBe('sk-test-0001')
    expect(JSON.stringify(file)).not.toContain('sk-test-0001')
  })
})
