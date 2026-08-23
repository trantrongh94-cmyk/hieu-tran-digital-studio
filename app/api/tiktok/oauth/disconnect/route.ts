import { NextResponse } from 'next/server'
import { getCurrentTikTokSessionId, TIKTOK_SESSION_COOKIE, secureCookieOptions } from '@/lib/tiktok/session'
import { tiktokTokenStore } from '@/lib/tiktok/token-store'
import { TikTokTokenStoreUnavailableError } from '@/lib/tiktok/redis'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export async function POST() {
  const sessionId = await getCurrentTikTokSessionId()
  let token = null
  let tokenStoreUnavailable = false

  if (sessionId) {
    try {
      token = await tiktokTokenStore.getBySession(sessionId)
    } catch (error) {
      tokenStoreUnavailable = error instanceof TikTokTokenStoreUnavailableError
    }
  }

  if (token) {
    const clientKey = process.env.TIKTOK_CLIENT_KEY?.trim()
    const clientSecret = process.env.TIKTOK_CLIENT_SECRET?.trim()
    if (clientKey && clientSecret) await fetch('https://open.tiktokapis.com/v2/oauth/revoke/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_key: clientKey, client_secret: clientSecret, token: token.access_token }), cache: 'no-store' }).catch(() => undefined)
  }

  if (sessionId) {
    try {
      await tiktokTokenStore.delete(sessionId)
      tokenStoreUnavailable = false
    } catch (error) {
      tokenStoreUnavailable = error instanceof TikTokTokenStoreUnavailableError
    }
  }

  const response = tokenStoreUnavailable
    ? NextResponse.json({ error: { code: 'token_store_unavailable', message: 'TikTok connection storage is temporarily unavailable.' } }, { status: 503 })
    : NextResponse.json({ connected: false })
  response.cookies.set(TIKTOK_SESSION_COOKIE, '', { ...secureCookieOptions, maxAge: 0 })
  return response
}
