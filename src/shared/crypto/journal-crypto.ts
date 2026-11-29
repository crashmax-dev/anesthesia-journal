import { gcm } from '@noble/ciphers/aes.js'
import { sha256 } from '@noble/hashes/sha2.js'
import { pbkdf2Async } from '@noble/hashes/pbkdf2.js'
import { bytesToUtf8, utf8ToBytes } from '@noble/ciphers/utils.js'

import { base64ToBytes, bytesToBase64, randomBytes } from '@/shared/crypto/bytes'

const aad = utf8ToBytes('anesthesia-journal-v1')

export async function deriveKey(pin: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  return pbkdf2Async(sha256, utf8ToBytes(pin), salt, {
    c: iterations,
    dkLen: 32,
    asyncTick: 10,
  })
}

export function encryptJson(value: unknown, key: Uint8Array): { iv: string, ciphertext: string } {
  const iv = randomBytes(12)
  const cipher = gcm(key, iv, aad)
  const encrypted = cipher.encrypt(utf8ToBytes(JSON.stringify(value)))
  return {
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(encrypted),
  }
}

export function decryptJson(iv: string, ciphertext: string, key: Uint8Array): unknown {
  const cipher = gcm(key, base64ToBytes(iv), aad)
  const plain = cipher.decrypt(base64ToBytes(ciphertext))
  return JSON.parse(bytesToUtf8(plain)) as unknown
}
