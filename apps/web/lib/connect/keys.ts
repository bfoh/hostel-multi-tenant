import { createHash, randomBytes } from 'node:crypto'

/**
 * Beddilo Connect API keys: `bdl_live_` and 40 random base-62 characters
 * (about 238 bits). Only the SHA-256 hash is stored (connect_api_keys); the
 * key is shown to the owner once, when it is created.
 */
export const API_KEY_PREFIX = 'bdl_live_'
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
const SECRET_LENGTH = 40

export function hashApiKey(key: string): string {
  return createHash('sha256').update(key, 'utf8').digest('hex')
}

/** True when the text has the shape of a Connect key (checked before any lookup). */
export function looksLikeApiKey(key: string): boolean {
  return new RegExp(`^${API_KEY_PREFIX}[A-Za-z0-9]{${SECRET_LENGTH}}$`).test(key)
}

export function generateApiKey(): { key: string; prefix: string; hash: string } {
  // Rejection sampling keeps every character equally likely.
  let secret = ''
  while (secret.length < SECRET_LENGTH) {
    for (const byte of randomBytes(64)) {
      if (byte < 248 && secret.length < SECRET_LENGTH) secret += ALPHABET[byte % 62]
    }
  }
  const key = `${API_KEY_PREFIX}${secret}`
  return { key, prefix: `${API_KEY_PREFIX}${secret.slice(0, 6)}`, hash: hashApiKey(key) }
}
