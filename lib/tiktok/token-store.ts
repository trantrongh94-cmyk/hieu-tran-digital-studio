import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto'
import { getTikTokRedis, TikTokTokenStoreUnavailableError } from '@/lib/tiktok/redis'

export type TikTokTokenBundle = {
  open_id: string
  scope: string[]
  access_token: string
  refresh_token: string
  access_expires_at: number
  refresh_expires_at: number
  token_type: string
  created_at: number
  updated_at: number
}

export interface TikTokTokenStore {
  getBySession(sessionId: string): Promise<TikTokTokenBundle | null>
  save(sessionId: string, token: TikTokTokenBundle): Promise<void>
  update(sessionId: string, token: TikTokTokenBundle): Promise<void>
  delete(sessionId: string): Promise<void>
}

type EncryptedTokenRecord = {
  version: 1
  iv: string
  authTag: string
  encryptedPayload: string
}

type EncryptedTokenPayload = TikTokTokenBundle & { session_id: string }

const KEY_PREFIX = 'tiktok:session:'
const TTL_SAFETY_MARGIN_MS = 30 * 1000

export class TikTokTokenExpiredError extends Error {
  constructor() {
    super('TikTok refresh token has expired.')
    this.name = 'TikTokTokenExpiredError'
  }
}

function encryptionKey() {
  const configuredKey = process.env.TOKEN_ENCRYPTION_KEY?.trim()
  if (!configuredKey) {
    throw new Error('TOKEN_ENCRYPTION_KEY is required to store TikTok tokens.')
  }
  return createHash('sha256').update(configuredKey).digest()
}

function encrypt(value: EncryptedTokenPayload): EncryptedTokenRecord {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv)
  const encryptedPayload = Buffer.concat([
    cipher.update(JSON.stringify(value), 'utf8'),
    cipher.final(),
  ])
  return {
    version: 1,
    iv: iv.toString('base64url'),
    authTag: cipher.getAuthTag().toString('base64url'),
    encryptedPayload: encryptedPayload.toString('base64url'),
  }
}

function decrypt(record: EncryptedTokenRecord, expectedSessionId: string): TikTokTokenBundle {
  if (
    record.version !== 1 ||
    typeof record.iv !== 'string' ||
    typeof record.authTag !== 'string' ||
    typeof record.encryptedPayload !== 'string'
  ) {
    throw new Error('Stored TikTok token record is invalid.')
  }

  const decipher = createDecipheriv(
    'aes-256-gcm',
    encryptionKey(),
    Buffer.from(record.iv, 'base64url'),
  )
  decipher.setAuthTag(Buffer.from(record.authTag, 'base64url'))
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(record.encryptedPayload, 'base64url')),
    decipher.final(),
  ]).toString('utf8')
  const payload = JSON.parse(plaintext) as EncryptedTokenPayload
  if (payload.session_id !== expectedSessionId) {
    throw new Error('Stored TikTok token payload is invalid.')
  }
  const { session_id: _sessionId, ...token } = payload
  return token
}

function keyForSession(sessionId: string) {
  return `${KEY_PREFIX}${sessionId}`
}

function ttlForToken(token: TikTokTokenBundle) {
  const ttl = token.refresh_expires_at - Date.now() - TTL_SAFETY_MARGIN_MS
  if (!Number.isFinite(ttl) || ttl <= 0) throw new TikTokTokenExpiredError()
  return Math.floor(ttl)
}

async function withTokenStore<T>(operation: () => Promise<T>) {
  try {
    return await operation()
  } catch (error) {
    if (
      error instanceof TikTokTokenStoreUnavailableError ||
      error instanceof TikTokTokenExpiredError
    ) throw error
    throw new TikTokTokenStoreUnavailableError()
  }
}

class RedisEncryptedTikTokTokenStore implements TikTokTokenStore {
  async getBySession(sessionId: string) {
    return withTokenStore(async () => {
      const record = await getTikTokRedis().get<EncryptedTokenRecord>(keyForSession(sessionId))
      return record ? decrypt(record, sessionId) : null
    })
  }

  async save(sessionId: string, token: TikTokTokenBundle) {
    await withTokenStore(async () => {
      await getTikTokRedis().set(
        keyForSession(sessionId),
        encrypt({ ...token, session_id: sessionId }),
        { px: ttlForToken(token) },
      )
    })
  }

  async update(sessionId: string, token: TikTokTokenBundle) {
    await this.save(sessionId, token)
  }

  async delete(sessionId: string) {
    await withTokenStore(async () => {
      await getTikTokRedis().del(keyForSession(sessionId))
    })
  }
}

export const tiktokTokenStore: TikTokTokenStore = new RedisEncryptedTikTokTokenStore()
