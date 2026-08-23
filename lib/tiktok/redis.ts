import { Redis } from '@upstash/redis'

export class TikTokTokenStoreUnavailableError extends Error {
  constructor() {
    super('TikTok token storage is unavailable.')
    this.name = 'TikTokTokenStoreUnavailableError'
  }
}

let redisClient: Redis | undefined

export function getTikTokRedis() {
  if (redisClient) return redisClient

  const url = process.env.KV_REST_API_URL?.trim()
  const token = process.env.KV_REST_API_TOKEN?.trim()
  if (!url || !token) throw new TikTokTokenStoreUnavailableError()

  redisClient = new Redis({ url, token })
  return redisClient
}
