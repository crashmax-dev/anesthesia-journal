import { describe, expect, it } from 'vitest'

import { base64ToBytes, bytesToBase64 } from '@/shared/crypto/bytes'
import { decryptJson, deriveKey, encryptJson } from '@/shared/crypto/journal-crypto'

describe('journal crypto', () => {
  it('крутит base64 без потерь', () => {
    const bytes = new Uint8Array([0, 255, 16, 32])
    expect(base64ToBytes(bytesToBase64(bytes))).toEqual(bytes)
  })

  it('выводит один ключ из одного PIN и расшифровывает снимок', async () => {
    const salt = new Uint8Array(16).fill(7)
    const key = await deriveKey('1234', salt, 1000)
    const again = await deriveKey('1234', salt, 1000)
    expect(again).toEqual(key)

    const secret = {
      version: 1,
      entries: [
        { id: 'e1' },
      ],
    }
    const encrypted = encryptJson(secret, key)
    expect(decryptJson(encrypted.iv, encrypted.ciphertext, key)).toEqual(secret)
    const other = await deriveKey('9999', salt, 1000)
    expect(() => decryptJson(encrypted.iv, encrypted.ciphertext, other)).toThrow()
  })
})
