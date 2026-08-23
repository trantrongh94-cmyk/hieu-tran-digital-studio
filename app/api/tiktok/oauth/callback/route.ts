import { randomBytes, timingSafeEqual } from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import { TIKTOK_OAUTH_STATE_COOKIE, TIKTOK_SESSION_COOKIE, secureCookieOptions } from '@/lib/tiktok/session'
import { tiktokTokenStore, type TikTokTokenBundle } from '@/lib/tiktok/token-store'
import { TikTokTokenStoreUnavailableError } from '@/lib/tiktok/redis'

const TOKEN_URL = 'https://open.tiktokapis.com/v2/oauth/token/'
function stateMatches(expected: string | undefined, actual: string | null) {
  if (!expected || !actual || expected.length !== actual.length) return false
  return timingSafeEqual(Buffer.from(expected), Buffer.from(actual))
}

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const safeError = (code: string) =>
    NextResponse.redirect(
      new URL(`/tiktok-post?oauth_error=${encodeURIComponent(code)}`, request.url),
    )
  const redirectUri = process.env.TIKTOK_REDIRECT_URI?.trim()
  const clientKey = process.env.TIKTOK_CLIENT_KEY?.trim()
  const clientSecret = process.env.TIKTOK_CLIENT_SECRET?.trim()
  if (!redirectUri || !clientKey || !clientSecret) return safeError('oauth_not_configured')
  const query = request.nextUrl.searchParams
  const responseError = query.get('error')
  const state = query.get('state')
  const stateCookie = request.cookies.get(TIKTOK_OAUTH_STATE_COOKIE)?.value
  if (responseError) return safeError('oauth_denied')
  if (!stateMatches(stateCookie, state)) return safeError('invalid_state')
  const code = query.get('code')
  if (!code) return safeError('missing_code')

  let payload: Record<string, unknown> | null
  try {
    const tokenResponse = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_key: clientKey, client_secret: clientSecret, code, grant_type: 'authorization_code', redirect_uri: redirectUri }),
      cache: 'no-store',
    })
    payload = (await tokenResponse.json().catch(() => null)) as Record<string, unknown> | null
    if (!tokenResponse.ok) return safeError('token_exchange_failed')
  } catch {
    return safeError('token_exchange_failed')
  }

  if (!payload || typeof payload.access_token !== 'string' || typeof payload.refresh_token !== 'string' || typeof payload.open_id !== 'string') return safeError('token_exchange_failed')
  const scope = typeof payload.scope === 'string' ? payload.scope.split(/[ ,]+/).filter(Boolean) : []
  if (!scope.includes('video.publish')) return safeError('video_publish_not_granted')
  const now = Date.now()
  const sessionId = randomBytes(32).toString('base64url')
  const bundle: TikTokTokenBundle = {
    open_id: payload.open_id,
    scope,
    access_token: payload.access_token,
    refresh_token: payload.refresh_token,
    access_expires_at: now + (typeof payload.expires_in === 'number' ? payload.expires_in : 0) * 1000,
    refresh_expires_at: now + (typeof payload.refresh_expires_in === 'number' ? payload.refresh_expires_in : 0) * 1000,
    token_type: typeof payload.token_type === 'string' ? payload.token_type : 'Bearer',
    created_at: now,
    updated_at: now,
  }

  try {
    await tiktokTokenStore.save(sessionId, bundle)
  } catch (error) {
    if (error instanceof TikTokTokenStoreUnavailableError) return safeError('token_store_unavailable')
    return safeError('token_storage_failed')
  }

  const response = NextResponse.redirect(new URL('/tiktok-post?connected=1', request.url))
  response.cookies.set(TIKTOK_SESSION_COOKIE, sessionId, { ...secureCookieOptions, maxAge: 60 * 60 * 24 * 365 })
  response.cookies.set(TIKTOK_OAUTH_STATE_COOKIE, '', { ...secureCookieOptions, maxAge: 0 })
  return response
}
