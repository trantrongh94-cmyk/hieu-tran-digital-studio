import { NextResponse } from 'next/server'
import { getCurrentTikTokSessionId, TIKTOK_SESSION_COOKIE, secureCookieOptions } from '@/lib/tiktok/session'
import { tiktokTokenStore } from '@/lib/tiktok/token-store'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export async function POST() {
  const sessionId = await getCurrentTikTokSessionId()
  const token = sessionId ? await tiktokTokenStore.getBySession(sessionId).catch(() => null) : null
  if (token) {
    const clientKey = process.env.TIKTOK_CLIENT_KEY?.trim()
    const clientSecret = process.env.TIKTOK_CLIENT_SECRET?.trim()
    if (clientKey && clientSecret) await fetch('https://open.tiktokapis.com/v2/oauth/revoke/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_key: clientKey, client_secret: clientSecret, token: token.access_token }), cache: 'no-store' }).catch(() => undefined)
  }
  if (sessionId) await tiktokTokenStore.delete(sessionId).catch(() => undefined)
  const response = NextResponse.json({ connected: false })
  response.cookies.set(TIKTOK_SESSION_COOKIE, '', { ...secureCookieOptions, maxAge: 0 })
  return response
}
