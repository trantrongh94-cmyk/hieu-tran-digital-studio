import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto'
import { mkdir, readFile, rename, writeFile } from 'fs/promises'
import path from 'path'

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

type StoredRecord = { iv: string; tag: string; ciphertext: string }
type StoredFile = Record<string, StoredRecord>
const STORE_DIRECTORY = path.join(process.cwd(), '.data')
const STORE_PATH = path.join(STORE_DIRECTORY, 'tiktok-tokens.json')

function encryptionKey() {
  const configuredKey = process.env.TOKEN_ENCRYPTION_KEY?.trim()
  if (!configuredKey) {
    throw new Error('TOKEN_ENCRYPTION_KEY is required to store TikTok tokens.')
  }
  return createHash('sha256').update(configuredKey).digest()
}

function encrypt(value: TikTokTokenBundle): StoredRecord {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv)
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(value), 'utf8'),
    cipher.final(),
  ])
  return {
    iv: iv.toString('base64url'),
    tag: cipher.getAuthTag().toString('base64url'),
    ciphertext: ciphertext.toString('base64url'),
  }
}

function decrypt(record: StoredRecord): TikTokTokenBundle {
  const decipher = createDecipheriv(
    'aes-256-gcm',
    encryptionKey(),
    Buffer.from(record.iv, 'base64url'),
  )
  decipher.setAuthTag(Buffer.from(record.tag, 'base64url'))
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(record.ciphertext, 'base64url')),
    decipher.final(),
  ]).toString('utf8')
  return JSON.parse(plaintext) as TikTokTokenBundle
}

async function readStore(): Promise<StoredFile> {
  try {
    return JSON.parse(await readFile(STORE_PATH, 'utf8')) as StoredFile
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return {}
    throw error
  }
}

async function writeStore(data: StoredFile) {
  await mkdir(STORE_DIRECTORY, { recursive: true })
  const temporaryPath = `${STORE_PATH}.${randomBytes(6).toString('hex')}.tmp`
  await writeFile(temporaryPath, JSON.stringify(data), { encoding: 'utf8', mode: 0o600 })
  await rename(temporaryPath, STORE_PATH)
}

class LocalEncryptedTikTokTokenStore implements TikTokTokenStore {
  async getBySession(sessionId: string) {
    const record = (await readStore())[sessionId]
    return record ? decrypt(record) : null
  }

  async save(sessionId: string, token: TikTokTokenBundle) {
    const data = await readStore()
    data[sessionId] = encrypt(token)
    await writeStore(data)
  }

  async update(sessionId: string, token: TikTokTokenBundle) {
    await this.save(sessionId, token)
  }

  async delete(sessionId: string) {
    const data = await readStore()
    delete data[sessionId]
    await writeStore(data)
  }
}

// Local-development implementation only. Replace this binding with a durable DB store in production.
export const tiktokTokenStore: TikTokTokenStore = new LocalEncryptedTikTokTokenStore()
