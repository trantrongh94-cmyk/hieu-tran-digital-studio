import { getCurrentTikTokSessionId } from '@/lib/tiktok/session'
import { tiktokTokenStore, type TikTokTokenBundle } from '@/lib/tiktok/token-store'

const TIKTOK_TOKEN_URL = 'https://open.tiktokapis.com/v2/oauth/token/'
const REFRESH_WINDOW_MS = 5 * 60 * 1000

export class TikTokNotConnectedError extends Error {
  constructor() {
    super('TikTok account is not connected.')
  }
}

function clientConfig() {
  const clientKey = process.env.TIKTOK_CLIENT_KEY?.trim()
  const clientSecret = process.env.TIKTOK_CLIENT_SECRET?.trim()
  if (!clientKey || !clientSecret) throw new Error('TikTok OAuth server configuration is incomplete.')
  return { clientKey, clientSecret }
}

function scopes(value: unknown) {
  return typeof value === 'string' ? value.split(/[ ,]+/).filter(Boolean) : []
}

export async function getValidTikTokAccessToken(sessionId?: string) {
  const currentSessionId = sessionId || (await getCurrentTikTokSessionId())
  if (!currentSessionId) throw new TikTokNotConnectedError()
  const token = await tiktokTokenStore.getBySession(currentSessionId)
  if (!token) throw new TikTokNotConnectedError()
  if (Date.now() + REFRESH_WINDOW_MS < token.access_expires_at) return token.access_token
  if (Date.now() >= token.refresh_expires_at) {
    await tiktokTokenStore.delete(currentSessionId)
    throw new TikTokNotConnectedError()
  }

  const { clientKey, clientSecret } = clientConfig()
  const body = new URLSearchParams({
    client_key: clientKey,
    client_secret: clientSecret,
    grant_type: 'refresh_token',
    refresh_token: token.refresh_token,
  })
  const response = await fetch(TIKTOK_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
    cache: 'no-store',
  })
  const payload = (await response.json().catch(() => null)) as Record<string, unknown> | null
  if (!response.ok || !payload || typeof payload.access_token !== 'string') {
    await tiktokTokenStore.delete(currentSessionId)
    throw new TikTokNotConnectedError()
  }

  const now = Date.now()
  const refreshed: TikTokTokenBundle = {
    ...token,
    access_token: payload.access_token,
    refresh_token: typeof payload.refresh_token === 'string' ? payload.refresh_token : token.refresh_token,
    scope: scopes(payload.scope).length ? scopes(payload.scope) : token.scope,
    access_expires_at: now + (typeof payload.expires_in === 'number' ? payload.expires_in : 0) * 1000,
    refresh_expires_at: now + (typeof payload.refresh_expires_in === 'number' ? payload.refresh_expires_in : Math.max(0, token.refresh_expires_at - now) / 1000) * 1000,
    token_type: typeof payload.token_type === 'string' ? payload.token_type : token.token_type,
    updated_at: now,
  }
  await tiktokTokenStore.update(currentSessionId, refreshed)
  return refreshed.access_token
}
