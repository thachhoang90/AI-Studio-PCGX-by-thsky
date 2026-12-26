import { generateKeyPairSync, sign } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { encodePayload } from '../../../shared/license'
import { verifyWith } from './webLicense'

describe('bản web kiểm khóa bằng WebCrypto', () => {
  it('nhận chữ ký đúng, từ chối chữ ký của cặp khóa khác', async () => {
    const pair = generateKeyPairSync('ed25519')
    const other = generateKeyPairSync('ed25519')
    const x = pair.publicKey.export({ format: 'jwk' }).x as string
    const payload = encodePayload({ id: '0123456789', ten: 'Lan', cap: '2026-12-26', han: '' })
    expect(await verifyWith(x, payload, sign(null, payload, pair.privateKey))).toBe(true)
    expect(await verifyWith(x, payload, sign(null, payload, other.privateKey))).toBe(false)
  })
})
